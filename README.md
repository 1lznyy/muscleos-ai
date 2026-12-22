<div align="center">

# MuscleOS AI — v1.0.0

**Strength training analytics · 力量训练分析与进阶追踪**

[Live demo](https://muscleos-ai.1lznyy.workers.dev/) · [2-minute v1.0 demo](docs/demo/MuscleOS-v1-Demo.mp4) · [Design report (中文)](docs/design-report-v1.pdf) · [Release notes](CHANGELOG.md) · [Engineering notes](docs/engineering.md) · [中文说明](README.zh-CN.md)

TypeScript · Vue 3 · Vue Router · React 19 · Hono · Cloudflare Workers + D1 · Workers AI

</div>

![MuscleOS dashboard showing weekly training volume, a muscle map and the underlying workout log](docs/screenshots/v1-overview.png)

**What should change after four sets of six on the bench press?** MuscleOS connects the answer to the exact sets a lifter logged. The dashboard tracks weekly volume, the muscle map filters the log, and a progression rule checks whether the same load was completed on two separate training days.

MuscleOS uses transparent training rules, with an opt-in cloud coaching Agent in this release and optional local Qwen through Ollama. The cloud Agent is active only after deploying this version with the Workers AI binding; the public URL may still serve an earlier build. The interface is in Simplified Chinese.

## v1.0 account and memory

Username/password sign-in with scrypt and per-user salts, one-time migration from legacy sign-in codes without changing account IDs, password change with session revocation, and D1-backed coach preferences with optimistic concurrency. Guest mode remains independent. [Authentication design](docs/auth.md) · [Memory design](docs/memory.md).

![v1.0 username and password entry](docs/screenshots/v1-login.png)

![Saved coach preference loaded in a new browser context](docs/screenshots/v1-memory.png)

## Training review and coaching

Open **AI 私教 → 训练复盘 → 查看报告** to compare adjacent 7, 14 or 30 day windows. The browser runs a [read-only workflow](shared/reviewSkill.ts) with a separate 30-day strength check. No model access is required.

- **Vue Router:** nine independently addressable hash routes; direct links, reload and browser Back/Forward preserve the shared training workspace.
- **Cloud coaching:** opt-in GLM-4.7-Flash via Workers AI. Native tool calls return deterministic, account-scoped metrics; the UI displays the model and actual tool trace. No API key in browser code.
- **Bounded read-only tools:** training volume, muscle distribution, strength trend, training history, plateau analysis and knowledge search. Schema validation, two inference rounds, at most three tools, 38-second Agent deadline (up to six additional seconds for independent retrieval after an early failure), rule fallback and IP rate limit. Training plans still require explicit confirmation.
- [Agent architecture, evaluation and deployment notes](docs/agent.md).


- **Exercise library:** 168 actions in 11 browsing categories, with subregion and equipment filters, selected shortcuts, personal training-frequency ordering and device-local favorites. The original six analytics groups are unchanged.
- Original anatomical thumbnails indicate muscle focus, not exercise technique.
- Account-scoped CSV history import with per-day preview, validation, and duplicate-date protection. It preserves repeated training sets within a day.
- Dated body-weight history and resting-energy expenditure estimates using Mifflin–St Jeor.
- The original cross-framework muscle map, training-cycle editor, and strength analytics are retained.

The import accepts a documented CSV interchange format. Private workout histories are never included in the repository. See [the Chinese guide](README.zh-CN.md#训练历史迁移).

## Explore the exercise library

![Desktop catalog with category, equipment and subregion filters](docs/screenshots/catalog-desktop.png)

<p align="center"><img src="docs/screenshots/catalog-mobile.png" width="31%" alt="Mobile exercise picker"><img src="docs/screenshots/catalog-mobile-page.png" width="31%" alt="Mobile exercise library"></p>

Select **动作库** from the sidebar, or tap the exercise field in **记录训练**. Tap a card to select it; the same record editor and API handle the save. Favorites are stored in the current browser per signed-in account; guest favorites last only for the session. The hero photograph is AI-generated editorial artwork; anatomical geometry is covered by [the existing MIT notice](LICENSE-body-map.txt).

## Try it in 60 seconds

Open the [live demo](https://muscleos-ai.1lznyy.workers.dev/) and choose **一键体验** for an isolated guest session. No registration is required.

1. Select **记录训练** and save **杠铃卧推** at 80 kg for 6 reps across 4 sets.
2. Refresh the page. Weekly volume rises by **1,920 kg** and chest volume increases by **4 sets**.
3. Select the chest on **肌群地图**. The log narrows to the exercises behind that number.
4. Open **AI 私教** and select **卧推可以加重吗**. The next target is four sets of eight at the same weight.

![Selecting the chest in the React body map filters the Vue log](docs/screenshots/selection.png)

## System architecture

```mermaid
flowchart LR
    Vue["Vue 3 + Router"] <-->|DOM property / CustomEvent| React["React muscle map"]
    Vue -->|JSON + Session Cookie| Hono["Hono API / Worker"]
    Hono --> DB["D1 / SQLite"]
    Hono --> Agent["Bounded coach Agent"]
    Agent --> Tools["Validated read-only training tools"]
    Agent --> RAG["Keyword + optional vector RAG"]
    Agent --> Model["Workers AI / local Ollama adapter"]
```

## Engineering decisions

| Problem | Implementation | Where to look |
|---|---|---|
| Keep a React visualization synchronized with Vue | Pass typed state through a DOM property. Return selections through a custom event. Unmount the React root on disconnect. | [Vue host](src/HeatPanel.vue) · [React element](src/MuscleMap.tsx) |
| Avoid counting split entries as two sessions | Group by training date before comparing completed sets at the same load. | [Progression rules](shared/performance.ts) |
| Keep guest records private | Resolve ownership on the server and scope writes by account and record ID. Reject stale-tab writes after account changes. | [API](server/api.ts) · [Isolation tests](tests/api.test.ts) |
| Run locally and on the edge | Use one Hono application with adapters for SQLite and D1. | [Store](server/storage.ts) · [Worker](server/worker.ts) |
| Support shareable pages without duplicating state | Vue Router hash navigation drives the same authenticated shell. | [Routes](src/router.ts) |
| Ground cloud coaching in logged metrics | Bounded tool calling; ownership resolved independently of model or client request. | [Agent](server/agent.ts) · [Tests](tests/agent.test.ts) |
| Keep coaching available without a model | Compute the summary first, label the answer source and require confirmation before applying a plan. | [Coach](src/CoachChat.vue) · [Rules](shared/coach.ts) |

[Read the case study](docs/engineering.md) for the component lifecycle, a two-session isolation experiment, and a proposed evaluation of model explanations.

## From a training session to a weekly review

<p align="center">
  <img src="docs/screenshots/mobile.png" width="29%" alt="Weekly training dashboard on mobile">
  <img src="docs/screenshots/log.png" width="29%" alt="Training log on mobile">
  <img src="docs/screenshots/body.png" width="29%" alt="Muscle distribution on mobile">
</p>

The body map assigns each exercise to one primary muscle group. It shows training distribution, not physiological recovery. Strength estimates are shown separately from recorded single-rep lifts.

## Verification

Local Chromium verified CSV import, reload persistence, duplicate-date protection, and a 390px mobile viewport. The catalog was also checked for combined filters, nested picker selection, saved workouts after reload, and horizontal overflow. The figures below are local test results, not a claim of production uptime.

**93 tests passed** in the v1.0 release candidate. The suite covers native tool-call protocol using mock model responses, deterministic metrics, session isolation, routing, component interactions, persistence, and runtime adapters. The previous public smoke check reached the fallback path twice; successful live generation and embeddings remain unverified for this patch. See [cloud evaluation](docs/cloud-eval.md).

| V8 coverage | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| All included files | 93.10% | 92.29% | 90.26% | 96.08% |
| Frontend | 90.11% | 91.15% | 88.68% | 93.79% |

[Current verification record](docs/verification-v1.md) · [Earlier coverage screenshot](docs/screenshots/coverage.png) · [Earlier per-component report](docs/coverage.md) · [Test configuration](vite.config.ts)

## Run locally

Use **Node.js 24** and npm. No cloud credentials or model are required.

~~~bash
git clone https://github.com/1lznyy/muscleos-ai.git
cd muscleos-ai
npm ci
npm run dev
~~~

Open [127.0.0.1:5173](http://127.0.0.1:5173/). Vite forwards API calls to port 8787. Local accounts and data are independent of the hosted demo.

~~~bash
npm run test:coverage
npm run build
npm run cloud:check
~~~

The last command performs a dry run. For the standalone build, run `node local-build/launch.mjs` after building and visit [127.0.0.1:5187](http://127.0.0.1:5187/).

[Windows and deployment guide](README.zh-CN.md) · [Third-party notices](THIRD-PARTY.txt)

[Historical release notes](README.history.md)

## Coach memory

Memory v2 stores explicitly saved preferences per authenticated account in D1 (SQLite for the local server). Signing into the same deployed site on another device loads the saved note. Revision-based writes prevent stale overwrites; guests retain only temporary page memory. Local rules ignore notes. Clearing is synchronized but does not recall earlier model requests. See the [Memory v2 implementation and verification guide](docs/memory.md).

## RAG · [检索实战指南](docs/rag.md)

Eight curated passages, keyword retrieval plus BGE-M3 cosine similarity (optional), source previews and opt-in reviewed JSONL export. Feedback stays in the browser. No automatic training. The vector index is an in-memory scan of eight passages, not an external vector database. Real embedding quality and latency remain unverified.
