# Engineering notes · MuscleOS AI

[Project overview](../README.md) · [Try the app](https://muscleos-ai.1lznyy.workers.dev/)

## What happens when a lifter logs four sets?

A lifter records a bench press at 80 kg for four sets of six. The same entry answers three different questions.

| Question | Calculation | Result |
|---|---|---|
| How much work was logged? | 80 × 6 × 4 | 1,920 kg of training volume |
| Which area changed on the map? | The exercise has one primary muscle group | Chest gains four sets |
| Is it time to add weight? | Four sets of six meet the starting target | The next target is four sets of eight at 80 kg |

A fourth number, 96 kg, comes from the Epley estimate for six repetitions. The [performance module](../shared/performance.ts) keeps this estimate separate from a recorded single. It discards estimates beyond ten repetitions. For the double-progression rule, it groups entries by day before comparing the same load across two sessions. Splitting a workout into two entries on one date cannot satisfy the two-session condition.

## One boundary between Vue and React

~~~mermaid
sequenceDiagram
    participant V as Vue HeatPanel
    participant E as muscle-map
    participant R as React MuscleMap
    V->>E: Set model property with counts and selection
    E->>R: Render in a shadow root
    R->>E: Select chest
    E-->>V: Dispatch muscle-select with group in detail
    V->>V: Filter rows and recompute selection
    V->>E: Update model
~~~

[HeatPanel.vue](../src/HeatPanel.vue) passes an object through a DOM property. The [custom element](../src/MuscleMap.tsx) caches it even if Vue sets the property before connection. Connecting creates a React root. Disconnecting unmounts it. Tests exercise early property assignment, keyboard selection, remounting and propagation back into the log.

This keeps React-specific rendering out of the Vue host. The cost is shipping two framework runtimes. With one visualization and a shared release cycle, a separately deployed microfrontend would add release coordination without solving a current requirement.

## Identity belongs to the server

The [Hono API](../server/api.ts) resolves the account from the session cookie. A write also checks the account identifier last seen by the tab. After an account switch, a stale tab receives 409. Update and delete statements match both the account and the entry ID.

The local SQLite and remote D1 adapters implement the same [Store interface](../server/storage.ts). Each environment has its own database and credentials. A guest fixture is copied into an isolated account. Guest access expires after two hours. Explicit sign-out removes that guest account, while abandoned accounts are cleaned up during subsequent authentication.

## What the tests establish

The release build passed 45 cases: 21 [component tests](../tests/components.test.ts), 13 [API and domain tests](../tests/api.test.ts), 5 [entry-point and adapter tests](../tests/entrypoints.test.ts), 2 [CSV import tests](../tests/import.test.ts), and 4 [catalog tests](../tests/catalog.test.ts).

| V8 scope | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| All included files | 93.71% | 92.80% | 91.11% | 96.00% |
| Frontend | 92.34% | 92.03% | 90.96% | 94.59% |
| Vue host | 86.90% | 92.10% | 82.47% | 88.83% |
| React map | 92.30% | 91.42% | 84.21% | 96.87% |

The [configuration](../vite.config.ts) includes src, shared and server, excludes src/main.ts, and enforces 60% per file on each metric. Run `npm run test:coverage` to inspect individual files in coverage/index.html. Some platform and model calls use test doubles.

A separate live check used two guest sessions with 17 records each. Adding a 123.25 kg entry in A raised its count to 18. B stayed at 17 and could not see the new entry. Deleting the test entry returned A to 17. This checks one isolation scenario. It does not measure concurrent load.

## Evaluation plan for the optional model

The public deployment uses deterministic rules. The local edition can ask Ollama to explain a summary. The model cannot write training records. Questions about plateaus and adding weight use explicit rules, and plans require confirmation.

A useful next experiment would hold the training history fixed and compare the rules with model-generated explanations. Measure numeric agreement, unsupported claims and response latency. Include sparse histories, duplicate dates and examples mixed with personal records. No model-quality result is claimed here.

## Import and body metrics

[The CSV parser](../shared/xunji.ts) validates dates, exercise names, load, repetitions, set keys and row totals. [The import panel](../src/ImportPanel.vue) presents per-day totals before requesting an authenticated write. The API inserts each day atomically only if no personal entries exist for that account and date. It preserves identical sets within one workout and rejects guest imports. Failed days can be retried without duplicating previously saved dates.

[WeightPanel](../src/WeightPanel.vue) records dated measurements. Resting energy expenditure uses the latest measurement and a validated profile (age, height and sex) and does not estimate total daily energy expenditure. Personal records and credentials remain out of the public repository.

## Exercise library

The UI-only taxonomy in [catalog.ts](../shared/catalog.ts) groups the existing validated names into 11 browsing categories. Existing primary groups, IDs, validation, import format and storage remain unchanged. The Vue library is reused both as a page and in the modal record selector. Its local favorites are scoped to the browser/account, and personal usage counts unique training dates excluding examples. Anatomy thumbnails reuse MIT-licensed geometry and do not represent exercise form. The independent React custom element remains unchanged.
