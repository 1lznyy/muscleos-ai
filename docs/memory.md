# Memory v2 · Account cloud synchronization / 跨设备同步

## Design

- The same account on the same deployed Worker loads its saved note when opening the coach page. The public Worker uses the existing D1 binding; local development uses a separate SQLite database, not the production account store.
- Migration 0003 adds coach_memory, keyed by account ID, with note (up to 240 UTF-16 code units at API validation), revision and updated_at. Existing workout, profile, cycle and weight tables are unchanged.
- Authenticated GET /api/coach/memory returns note, revision and updatedAt. PUT accepts note and the last fetched revision. Account ownership comes from the authenticated session, never the body. Visitors are denied access.
- Atomic compare-and-swap returns HTTP 412 on stale revision. Clearing is a versioned empty note rather than deletion, preventing resurrection by an old device. A failed request retains the draft; copy the draft before reloading if necessary.
- The registered-account model request reads the authoritative account note, not the client-supplied note. Local rules ignore notes. Guest notes are transient and sent only with opted-in model requests.
- Legacy browser notes are copied only on explicit user action and removed locally after a successful save. No automatic upload, automatic extraction, or training of model weights. Conversation history and reviewed feedback are not synchronized by this feature.

## Deployment and acceptance

1. From the updated checkout, install locked dependencies, run tests and build. Run the Wrangler deployment dry-run.
2. Confirm the Cloudflare account owns the existing muscleos-ai Worker and muscleos-db D1. Apply `npx.cmd wrangler d1 migrations apply DB --remote` before `npx.cmd wrangler deploy`. Never recreate D1.
3. Sign into a test account on the deployed site, open AI 私教 → 私教记忆; enter a non-sensitive note and save. Open the same site on another browser/device, sign into the same account and confirm it loads. Change the note and reload the first page.
4. Open both devices on the same revision, save different values from the two devices. The second stale save should fail without overwriting; reload to see the new value.
5. Clear from one device, reload the other; confirm no note. A different account and a visitor must never see the first account's memory.
6. Optionally enable cloud inference and ask a relevant question. Confirm model source and note use; model quality is not guaranteed. Cloud inference can incur usage charges. Storage acceptance does not require live model calls.

Local automated verification: 91 tests passed, line coverage 96.04%; migration tested with existing data in SQLite and also applied to Wrangler local D1. Production build and Worker dry-run passed. Remote migration, actual deployment and real two-device acceptance remain to be performed by the account owner.
