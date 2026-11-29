// Page side. WORKER_URL is filled in after the owner deploys the Worker. If it is empty, the local MIE engine answers.
var WORKER_URL = '';
async function askLLM(message, intent, missing, facts, history) {
  if (!WORKER_URL) return null;
  try {
    var r = await fetch(WORKER_URL + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: message, intent: intent, missing: missing, facts: facts, history: history }) });
    var j = await r.json();
    return j && j.source === 'llm' ? j.reply : null; // null => show the local engine's reply
  } catch (e) { return null; }
}
