# MuscleOS AI: read-only training Agent

## Architecture

```mermaid
flowchart LR
 U[Vue coach / opt-in] --> A[Hono authenticated endpoint]
 A --> D[(D1 / account-scoped entries)]
 A --> M[Workers AI: GLM-4.7-Flash]
 M -->|native tool calls| V[Strict allowlist and argument validation]
 D --> T[Deterministic training tools]
 V --> T
 T -->|tool result and call ID| M
 M -->|answer and actual evidence trace| U
 A -->|unavailable or timeout| F[Existing local training rules]
```

The Vue shell keeps all shared workout state. Vue Router hash history selects
one of nine panels and avoids adding a server-side SPA rewrite. Example:
`/#/coach`. Existing React custom-element event/property communication is unchanged.

## Tool contracts

| Tool | Parameters | Evidence |
|---|---|---|
| analyze_plateau | exact catalog exercise name | compare maximum load at equal reps across the last three distinct training days within 30 days |
| get_training_volume | days: 7, 14 or 30 | volume, sets, active days, previous-period delta |
| get_muscle_volume | days: 7, 14 or 30 | six primary muscle groups, kg and sets |
| get_strength_trend | exact catalog exercise name | recent 30-day performance, measured vs estimated strength, progression rules |
| get_training_history | exact catalog exercise name | at most ten recent recorded entries |
| search_knowledge | query: nonempty text, up to 240 characters | BGE-M3 plus lexical retrieval, matching passage IDs and source references |

The model chooses tools via the documented function-calling protocol; a second
inference consumes the matching tool-call results. No database mutation tool
exists. Invalid arguments, unknown tool names, missing tool calls, repeated IDs
and overlong tool chains fail closed to the existing rule explanation.
The server uses the authenticated owner and profile's demo visibility, not a
client-supplied owner or aggregate. Strength tools prefer personal records when
present; sample results are flagged. Tool outputs, retrieved passages, the submitted question, saved notes and recent two questions may be transmitted.  No login code, owner ID, nickname,
body measurements or database file is sent. A user can still type personal
information: the UI warns against it and defaults cloud transmission to off.
Plans remain deterministic drafts and require explicit confirmation.

The API makes at most two generation requests, one embedding request and at most three tool calls and a
38-second Agent deadline. An independent embedding fallback can take up to six additional seconds if embedding was not attempted. A pending provider invocation may still finish
after a timeout; no second call starts if the first finishes after the deadline.
Workers AI can incur usage charges depending on the account and quota. The
separate approximate per-IP limit (four coach requests/minute) is not a global
spend cap. Use Cloudflare usage monitoring; remove the AI binding to disable
the cloud feature. Model outputs remain fallible; tool trace is evidence of
execution, not a guarantee that prose is correct.

## Verification

- 93 automated tests; V8 line coverage 96.08%, branch coverage 92.29%.
- Unit tests exercise deterministic metrics, argument validation, tool IDs,
  failure paths, deadlines and account isolation with a mock inference provider.
- Integration tests exercise route selection, profile reload, Back navigation,
  opt-in and true source labels (mocked provider).
- Production frontend/local build and Wrangler dry-run passed. Chromium checked all nine routes, direct link after login, refresh, Back/Forward and 390px mobile width without horizontal overflow. The cloud UI was checked using a simulated response, not live inference.
- **Not tested:** live cloud model quality, latency, provider quota/availability
  or successful inference in the updated production deployment. Automated tests are not a model accuracy benchmark. See [cloud evaluation](cloud-eval.md).

## Existing Worker deployment (v1.0 migrations required)

Existing D1 binding remains unchanged. After authenticating in the account
that owns muscleos-ai, apply the additive migrations to its existing D1 before
deploying the updated Worker. Do not recreate the database. Use:

```powershell
npm.cmd ci
npm.cmd run test:coverage
npm.cmd run build
npm.cmd run cloud:check
npx.cmd wrangler d1 migrations apply DB --remote
npx.cmd wrangler deploy
```

Confirm Workers AI access and account billing/usage limits first.
After deploying go to https://muscleos-ai.1lznyy.workers.dev/#/coach,
choose guest access, enable the cloud toggle and ask “总结本周容量”.
Verify the source says Workers AI, at least one tool trace is rendered, and
the answer agrees with the dashboard. Disable the toggle and repeat to check
rule fallback. Test a second guest or personal account for data separation.
If the cloud model fails, the reply must show fallback, not a fake model success.
If the production page is still the previous release, check the Worker deployment
version and hard refresh. Do not delete or recreate D1.

References:
- https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/
- https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/

## Local training review

The review runs get_training_volume and get_muscle_volume in the browser. Selecting a lift adds get_strength_trend and analyze_plateau for the last 30 days. These functions share the validated executor in shared/coachTools.ts. The report hides comparisons when either period lacks data and excludes demo rows if either period includes personal records. See tests/review.test.ts.

## Coach memory

Memory v2 stores explicitly saved preferences per authenticated account in D1 (SQLite for the local server). Signing into the same deployed site on another device loads the saved note. Revision-based writes prevent stale overwrites; guests retain only temporary page memory. Local rules ignore notes. Clearing is synchronized but does not recall earlier model requests. See the [Memory v2 implementation and verification guide](memory.md).

## RAG · [检索实战指南](rag.md)

Eight curated passages, keyword retrieval plus BGE-M3 cosine similarity (optional), source previews and opt-in reviewed JSONL export. Feedback stays in the browser. No automatic training. The vector index is an in-memory scan of eight passages, not an external vector database. Real embedding quality and latency remain unverified.
