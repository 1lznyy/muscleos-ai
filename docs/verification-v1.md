# v1.0.0 release-candidate verification

2026-12-22. Tests ran against the release candidate, not the hosted production service.

| Check | Result |
| --- | --- |
| Vitest / V8 | 9 files, 93 tests passed |
| Aggregate coverage (statements / branches / functions / lines) | 93.10% / 92.29% / 90.26% / 96.08% |
| Frontend coverage | 90.11% / 91.15% / 88.68% / 93.79% |
| Per-file threshold (all four metrics) | 60%, passed for included files |
| Type checking and production build | Passed |
| Wrangler deployment dry run | Passed |
| Local D1 additive migrations 0001–0004 | Passed |
| Local Workerd + D1 smoke | Unauthenticated GET 401; register 200; memory PUT 200; separate session login 200; memory GET 200; note equals saved text |
| Local two-browser-context UI | Saved preference was loaded after signing into the same account in a fresh context (local SQLite) |

Reproduce tests using Node.js 24: `npm ci`, `npm run test:coverage`, `npm run build`, `npm run cloud:check`. Inspect `coverage/index.html` for per-file results. Source and test data are synthetic; no private user history, credentials or session tokens are included.

![Memory loaded in a fresh session on the local test account](screenshots/v1-memory.png)

Production deployment, actual cloud password-derivation resource limits, real model responses and real embeddings remain pending owner verification. The video is a captioned recording of actual local UI interaction, edited to about two minutes; it does not show a production model response. No password recovery email is implemented.
