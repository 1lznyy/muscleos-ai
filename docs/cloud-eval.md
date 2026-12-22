# Cloud Agent and retrieval: reliability and live evaluation

## Observed baseline
On the previous public deployment, an isolated guest's failure-to-train question returned a keyword excerpt; a weekly-volume question returned the local calculation and reported that cloud inference was unavailable. These two requests do not establish the provider failure cause. The earlier implementation hid errors and shared a 25-second timeout across two completions and retrieval.

## Reliability patch
- GLM-4.7-Flash: turn off thinking via documented chat_template_kwargs, use a 38-second bounded Agent deadline and preserve strict read-only tool schemas and call IDs.
- Distinguish routing, tool validation, embedding and final answer. Structured logs include stage, code, elapsed time, and numeric HTTP status when available; no questions, answers, tool data, account IDs, or credentials are recorded by this diagnostic code.
- If generation fails before an embedding attempt, try BGE-M3 independently (6-second deadline). If retrieval already completed, retain that result without repeating it. A successful embedding does not mean generation succeeded.
- Explicit cloud opt-in, two generation requests maximum, one embedding request maximum, existing four-per-minute limiter and all D1 bindings remain.
- A provider invocation may continue after a timeout; this deadline bounds the application response rather than cancelling the upstream request.

## Live smoke evaluation
After deploying the patch using the existing Cloudflare account, run from the repository root:

```powershell
node scripts/eval-cloud.mjs --live
```

The opt-in script may use paid Workers AI quota. It creates one independent temporary guest, makes three sequential cloud requests, then deletes only that guest. No user account or test write to training records is required. JSON lines report latency, model generation availability, expected tool name, knowledge passage IDs and hybrid status. Exit code 1 indicates at least one required check failed. The semantic case checks hybrid retrieval and an expected passage, not pure vector recall or model accuracy (the LLM may rewrite the query into a keyword).

Expected checks:
| Case | Expected evidence |
| --- | --- |
| Seven-day volume | get_training_volume |
| Semantic paraphrase | search_knowledge, hybrid, M1 |
| Bench press plateau | analyze_plateau |

For debugging failures, open another terminal running `npx wrangler tail muscleos-ai` before the smoke test. Inspect `coach_inference` events: routing/provider_error suggests first provider request failed; answer/timeout localizes a later timeout; embedding/keyword_fallback indicates unsuccessful vector validation or provider response. Check Workers AI usage and the official model documentation if provider errors persist. Do not publish tokens or raw request bodies.

## Evidence level
85 automated tests passed; line coverage 95.82%, branch coverage 92.29%. Includes mocked protocol, stage diagnostics, independent embeddings, and frontend source labels. Model quality is **not** established. The live smoke script must be run against the newly deployed Worker; its three prompts are functional checks, not a representative benchmark. Expand into held-out queries and report Recall@K, tool selection accuracy and citation correctness before making quality claims.

Provider documentation: https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/ and https://developers.cloudflare.com/workers-ai/models/bge-m3/.
