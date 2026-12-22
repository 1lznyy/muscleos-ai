<div align="center">

# MuscleOS AI

**Strength training analytics · 力量训练分析与进阶追踪**

[Live demo](https://muscleos-ai.1lznyy.workers.dev/) · [2-minute walkthrough (earlier UI)](docs/demo/MuscleOS-Demo.mp4) · [Engineering notes](docs/engineering.md) · [中文说明](README.zh-CN.md)

TypeScript · Vue 3 · React 19 · Web Components · Hono · Cloudflare Workers + D1

</div>

![MuscleOS dashboard showing weekly training volume, a muscle map and the underlying workout log](docs/screenshots/overview.png)

**What should change after four sets of six on the bench press?** MuscleOS connects the answer to the exact sets a lifter logged. The dashboard tracks weekly volume, the muscle map filters the log, and a progression rule checks whether the same load was completed on two separate training days.

The public demo uses transparent training rules. The local edition optionally runs Qwen through Ollama for explanations. The interface is in Simplified Chinese.

## Latest update

- 168 exercises across six primary muscle groups.
- Account-scoped CSV history import with per-day preview, validation, and duplicate-date protection. It preserves repeated training sets within a day.
- Dated body-weight history and resting-energy expenditure estimates using Mifflin–St Jeor.
- The original cross-framework muscle map, training-cycle editor, and strength analytics are retained.

The import accepts a documented CSV interchange format. Private workout histories are never included in the repository. See [the Chinese guide](README.zh-CN.md#训练历史迁移).

## Try it in 60 seconds

Open the [live demo](https://muscleos-ai.1lznyy.workers.dev/) and choose **一键体验** for an isolated guest session. No registration is required.

1. Select **记录训练** and save **杠铃卧推** at 80 kg for 6 reps across 4 sets.
2. Refresh the page. Weekly volume rises by **1,920 kg** and chest volume increases by **4 sets**.
3. Select the chest on **肌群地图**. The log narrows to the exercises behind that number.
4. Open **AI 私教** and select **卧推可以加重吗**. The next target is four sets of eight at the same weight.

![Selecting the chest in the React body map filters the Vue log](docs/screenshots/selection.png)

## Engineering decisions

| Problem | Implementation | Where to look |
|---|---|---|
| Keep a React visualization synchronized with Vue | Pass typed state through a DOM property. Return selections through a custom event. Unmount the React root on disconnect. | [Vue host](src/HeatPanel.vue) · [React element](src/MuscleMap.tsx) |
| Avoid counting split entries as two sessions | Group by training date before comparing completed sets at the same load. | [Progression rules](shared/performance.ts) |
| Keep guest records private | Resolve ownership on the server and scope writes by account and record ID. Reject stale-tab writes after account changes. | [API](server/api.ts) · [Isolation tests](tests/api.test.ts) |
| Run locally and on the edge | Use one Hono application with adapters for SQLite and D1. | [Store](server/storage.ts) · [Worker](server/worker.ts) |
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

Local Chromium verified CSV import, reload persistence, duplicate-date protection, and a 390px mobile viewport. The figures below are local test results, not a claim of production uptime.

**41 tests passed** in the release build. The suite covers component interaction, API behavior, persistence, and runtime adapters.

| V8 coverage | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| All included files | 93.17% | 92.17% | 90.74% | 95.74% |
| Frontend | 91.96% | 91.68% | 90.62% | 94.31% |

[Coverage screenshot](docs/screenshots/coverage.png) · [Per-component report](docs/coverage.md) · [Test configuration](vite.config.ts)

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
