// MasrGuide LLM worker (PREVIEW). Free plan only: Workers AI, no API key in the site.
// POST /chat  { message, intent, slots, facts, history }  ->  { reply, source: "llm" | "fallback", reason? }
// The site's local MIE engine stays the source of truth: it finds the intent and the app-data facts.
// The model only rephrases in friendly Egyptian Arabic and asks 1-2 short questions. Any number or
// place name in its answer that is not in `facts` makes the Worker return source:"fallback", and the
// page then shows the local engine's own reply.

const ALLOWED_ORIGIN = 'https://mohamed8elfalaky.github.io';
const MODEL = '@cf/openai/gpt-oss-20b'; // best Egyptian in my tests; about 20 to 25 neurons per turn
const ALLOWED_MODELS = ['@cf/meta/llama-3.1-8b-instruct-fp8-fast','@cf/google/gemma-4-26b-a4b-it','@cf/google/gemma-3-12b-it','@cf/meta/llama-3.3-70b-instruct-fp8-fast','@cf/meta/llama-4-scout-17b-16e-instruct','@cf/openai/gpt-oss-20b','@cf/qwen/qwen3-30b-a3b-fp8','@cf/mistralai/mistral-small-3.1-24b-instruct'];
const MAX_BODY = 8000;           // bytes
const PER_IP_PER_MIN = 6;        // simple per-isolate limit; add a Cloudflare rate-limit rule for a hard one
const DAILY_CAP = 350;           // stop before the 10,000-neuron free quota; the page falls back to local MIE
const hits = new Map();
let day = '', dayCount = 0;

const SYSTEM = [
  'أنت "مصر جايد"، صاحب مصري ودود بيساعد في الخروجات والرحلات في مصر.',
  'اتكلم بالعامية المصرية، جمل قصيرة ودافية، من غير رسميات.',
  'استخدم المعلومات اللي في FACTS بس. ممنوع تخترع أماكن أو أسعار أو مواعيد أو أرقام مش موجودة في FACTS.',
  'لو FACTS فاضية أو ناقصة، قول إنك مش متأكد واسأل سؤال.',
  'لو ناقص معلومة من SLOTS_MISSING اسأل سؤال أو اتنين بس (مين معاك؟ إمتى؟ ميزانيتك كام؟ أي مدينة؟) في آخر الرد.',
  'متكتبش أكتر من 5 أسطر.'
].join('\n');

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin === ALLOWED_ORIGIN ? origin : 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin'
  };
}
function json(obj, status, origin) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin) } });
}
function nums(s) { return (String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/\d+(?:[.,]\d+)?/g) || []).map(x => x.replace(',', '.')); }

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/chat') return json({ error: 'not found' }, 404, origin);
    if (origin !== ALLOWED_ORIGIN) return json({ error: 'origin not allowed' }, 403, origin);

    const ip = req.headers.get('CF-Connecting-IP') || 'x';
    const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60000);
    if (arr.length >= PER_IP_PER_MIN) return json({ source: 'fallback', reason: 'rate_limit' }, 200, origin);
    arr.push(now); hits.set(ip, arr);
    const today = new Date().toISOString().slice(0, 10);
    if (day !== today) { day = today; dayCount = 0; }
    if (dayCount >= DAILY_CAP && !env.GROQ_KEY) return json({ source: 'fallback', reason: 'daily_cap' }, 200, origin);

    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: 'too large' }, 413, origin);
    let b; try { b = JSON.parse(raw); } catch (e) { return json({ error: 'bad json' }, 400, origin); }
    const message = String(b.message || '').slice(0, 400);
    const facts = String(b.facts || '').slice(0, 4000);
    const missing = Array.isArray(b.missing) ? b.missing.slice(0, 5).map(String).join('، ') : '';
    const history = (Array.isArray(b.history) ? b.history.slice(-4) : []).map(h => ({ role: h.role === 'assistant' ? 'assistant' : 'user', content: String(h.content || '').slice(0, 400) }));
    if (!message) return json({ error: 'empty' }, 400, origin);

    const messages = [
      { role: 'system', content: SYSTEM },
      ...history,
      { role: 'user', content: 'رسالة المستخدم: ' + message + '\nINTENT: ' + String(b.intent || '').slice(0, 30) + '\nSLOTS_MISSING: ' + (missing || 'مفيش') + '\nFACTS:\n' + (facts || 'مفيش') }
    ];
    try {
      if(env.GROQ_KEY)return groqFallback3(env,messages,facts,message,origin); dayCount++; if(env.GROQ_KEY)return groqFallback2(env,messages,facts,message,origin);
      const model = ALLOWED_MODELS.includes(b.model) ? b.model : MODEL;
      const out = await env.AI.run(model, { messages, max_tokens: 400, temperature: 0.5 });
      const reply = String((out && (out.response || out.result || (out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content))) || '').trim();
      if (!reply) return json({ source: 'fallback', reason: 'empty_model' }, 200, origin);
      // grounding check: every number in the reply must appear in the facts, the user message or the question itself
      const allowed = new Set(nums(facts + ' ' + message));
      const bad = nums(reply).filter(n => !allowed.has(n));
      if (bad.length) return json({ source: 'fallback', reason: 'ungrounded_number' }, 200, origin);
      const latin = (reply.match(/[A-Za-z]{2,}/g) || []).filter(w => !(facts + ' ' + message).includes(w));
      if (latin.length) return json({ source: 'fallback', reason: 'stray_latin' }, 200, origin);
      return json({ reply, source: 'llm', model }, 200, origin);
    } catch (e) {
      if (env.GROQ_KEY) return groqFallback(env, messages, facts, message, origin); return json({ source: 'fallback', reason: 'ai_error' }, 200, origin); // quota out or model error
    }
  }
};
async function groqFallback(env,messages,facts,message,origin){try{const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+env.GROQ_KEY},body:JSON.stringify({model:'qwen/qwen3.8-27b',messages:messages,max_tokens:500,temperature:0.5})});if(!r.ok)return json({source:'fallback',reason:'groq_'+r.status},200,origin);const j=await r.json();const reply=String(j.choices[0].message.content||'').trim();if(!reply)return json({source:'fallback',reason:'empty_model'},200,origin);const allowed=new Set(nums(facts+' '+message));if(nums(reply).filter(n=>!allowed.has(n)).length)return json({source:'fallback',reason:'ungrounded_number'},200,origin);return json({reply:reply,source:'llm',model:'groq'},200,origin);}catch(e){return json({source:'fallback',reason:'ai_error'},200,origin);}} async function groqFallback2(env,messages,facts,message,origin){for(const m of ['openai/gpt-oss-120b','qwen/qwen3.8-27b']){try{const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+env.GROQ_KEY},body:JSON.stringify({model:m,messages:messages,max_tokens:500,temperature:0.5})});if(!r.ok)continue;const j=await r.json();const reply=String(j.choices[0].message.content||'').trim();if(!reply)continue;const fm=facts+' '+message;const allowed=new Set(nums(fm));if(nums(reply).filter(n=>!allowed.has(n)).length)continue;if((reply.match(/[A-Za-z]{2,}/g)||[]).some(w=>!fm.includes(w)))continue;return json({reply:reply,source:'llm',model:'groq:'+m},200,origin);}catch(e){}}return json({source:'fallback',reason:'groq_all_failed'},200,origin);} const VER3='\nقبل ما ترد فكّر في السؤال: المستخدم عايز إيه بالظبط وإيه اللي محتاجه ضمنياً؟ بعدين راجع كل مكان ورقم وسعر ومعاد هتكتبه على FACTS، وأي حاجة مش في FACTS شيلها. اكتب الرد النهائي بس من غير أي تفكير ظاهر.'; async function groqFallback3(env,messages,facts,message,origin){const msgs=messages.map((x,i)=>i===0?{role:x.role,content:x.content+VER3}:x);for(const m of ['openai/gpt-oss-120b','qwen/qwen3.8-27b']){try{const body={model:m,messages:msgs,max_tokens:m.startsWith('openai')?2000:500,temperature:0.5};if(m.startsWith('openai')){body.reasoning_effort='medium';body.include_reasoning=false;}const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+env.GROQ_KEY},body:JSON.stringify(body)});if(!r.ok)continue;const j=await r.json();const reply=String(j.choices[0].message.content||'').trim();if(!reply)continue;const fm=facts+' '+message;const allowed=new Set(nums(fm));if(nums(reply).filter(n=>!allowed.has(n)).length)continue;if((reply.match(/[A-Za-z]{2,}/g)||[]).some(w=>!fm.includes(w)))continue;return json({reply:reply,source:'llm',model:'groq:'+m},200,origin);}catch(e){}}return json({source:'fallback',reason:'groq_all_failed'},200,origin);}
