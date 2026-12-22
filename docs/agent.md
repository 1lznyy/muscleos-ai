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

The model chooses tools via the documented function-calling protocol; a second
inference consumes the matching tool-call results. No database mutation tool
exists. Invalid arguments, unknown tool names, missing tool calls, repeated IDs
and overlong tool chains fail closed to the existing rule explanation.
The server uses the authenticated owner and profile's demo visibility, not a
client-supplied owner or aggregate. Strength tools prefer personal records when
present; sample results are flagged. Only tool outputs and the submitted question
and recent two questions are transmitted. No login code, owner ID, nickname,
body measurements or database file is sent. A user can still type personal
information: the UI warns against it and defaults cloud transmission to off.
Plans remain deterministic drafts and require explicit confirmation.

The API makes at most two model requests with at most three tool calls and a
25-second response timeout. A pending provider invocation may still finish
after a timeout; no second call starts if the first finishes after the deadline.
Workers AI can incur usage charges depending on the account and quota. The
separate approximate per-IP limit (four coach requests/minute) is not a global
spend cap. Use Cloudflare usage monitoring; remove the AI binding to disable
the cloud feature. Model outputs remain fallible; tool trace is evidence of
execution, not a guarantee that prose is correct.

## Verification

- 60 automated tests; V8 line coverage 96.36%, branch coverage 93.04%.
- Unit tests exercise deterministic metrics, argument validation, tool IDs,
  failure paths, deadlines and account isolation with a mock inference provider.
- Integration tests exercise route selection, profile reload, Back navigation,
  opt-in and true source labels (mocked provider).
- Production frontend/local build and Wrangler dry-run passed. Chromium checked all nine routes, direct link after login, refresh, Back/Forward and 390px mobile width without horizontal overflow. The cloud UI was checked using a simulated response, not live inference.
- **Not tested:** live cloud model quality, latency, provider quota/availability
  or production deployment. Automated tests are not a model accuracy benchmark.

## Existing Worker deployment (no database migration required)

Existing D1 binding remains unchanged. After authenticating in the account
that owns muscleos-ai, run the existing Deploy-Online.cmd from the updated
repository. It installs locked dependencies, runs coverage/build and deploys
to the existing Worker. Alternatively:

```powershell
npm.cmd ci
npm.cmd run test:coverage
npm.cmd run build
npm.cmd run cloud:check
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
