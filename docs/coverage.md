# Component coverage

[Overview](../README.md) · [Tests](../tests) · [V8 configuration](../vite.config.ts)

Vitest 5.1.2 on Node.js 24. Latest local release build: 45 tests passed. Each included file must meet 60% on all four metrics. Overall line coverage is 96.00%; frontend line coverage is 94.59%.

| Component | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| [App.vue](../src/App.vue) | 86.75 | 91.48 | 81.3 | 89.16 |
| [ExerciseLibrary.vue](../src/ExerciseLibrary.vue) | 98.55 | 96.33 | 97.29 | 98.18 |
| [CoachChat.vue](../src/CoachChat.vue) | 93.93 | 86.95 | 100 | 96.72 |
| [CycleBoard.vue](../src/CycleBoard.vue) | 98.85 | 94.2 | 97.56 | 100 |
| [ImportPanel.vue](../src/ImportPanel.vue) | 92.5 | 88.57 | 100 | 100 |
| [MetricStrip.vue](../src/MetricStrip.vue) | 92.85 | 85 | 80 | 100 |
| [MuscleMap.tsx](../src/MuscleMap.tsx) | 92.3 | 91.42 | 84.21 | 96.87 |
| [SessionGate.vue](../src/SessionGate.vue) | 87.67 | 88.6 | 100 | 91.04 |
| [StrengthLab.vue](../src/StrengthLab.vue) | 97.5 | 92.85 | 95.83 | 100 |
| [VolumeChart.vue](../src/VolumeChart.vue) | 98.18 | 96.29 | 96.87 | 100 |
| [WeightPanel.vue](../src/WeightPanel.vue) | 97.14 | 92 | 100 | 100 |

![Latest coverage summary](screenshots/coverage.png)

Run `npm run test:coverage`, open `coverage/index.html`, and select **src** for line-level detail. The entry point src/main.ts is excluded. Some runtime bindings are mocked. These tests do not measure production uptime or model accuracy.
