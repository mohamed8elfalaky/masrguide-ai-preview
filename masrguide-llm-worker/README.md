# MasrGuide LLM Worker (preview, free plan)
Cloudflare Worker with the Workers AI binding. No key in the site. Origin locked to https://mohamed8elfalaky.github.io.
Free allocation is 10,000 neurons a day (https://developers.cloudflare.com/workers-ai/platform/pricing/). With llama-3.1-8b-instruct-fp8-fast one turn is about 8 neurons, so roughly 1,000 turns a day. The Worker stops at 900 a day and the page falls back to the local MIE engine.
Deploy: `npx wrangler deploy` from this folder after `npx wrangler login`. Then set WORKER_URL in llm-client.js.
Not tested against the real Workers AI yet (needs the owner's Cloudflare account).

## Status (Nov 29, 17:12)
Deployed on the owner's free Cloudflare account: https://masrguide-llm.mo-elfalaky7-622.workers.dev (POST /chat, origin locked). Workers AI binding: AI. Default model @cf/openai/gpt-oss-20b. In tests gemma-4-26b returned empty text, and qwen3-30b and gemma-3-12b returned errors, so they are not used.
