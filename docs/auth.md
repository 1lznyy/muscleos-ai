# Auth v2 / v1.0 authentication

- The default interface registers a case-insensitive ASCII username (3–24 characters) and a separate display nickname. Passwords are 12–128 characters. The existing guest mode is untouched.
- `server/password.ts` uses Node-compatible scrypt (N=16384, r=8, p=5), independent 16-byte random salts, a 32-byte hash and timing-safe comparison. The versioned algorithm identifier permits later upgrades. Unknown usernames perform the same derivation. Passwords are not stored or logged. The parameters follow one of [OWASP's scrypt configurations](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). [Workers node crypto compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/) applies to the configured compatibility date.
- Migration 0004 adds a separate credentials table linked to the immutable account ID. Unique owner and username constraints protect concurrent binding. Successful binding clears the legacy code hash and revokes old sessions in a single transaction; all workouts, body weight and memory stay with the same account ID.
- Password changes require the previous password, atomically replace the hash with a fresh salt, and revoke other sessions. A conditional session insert protects against concurrent credential changes. Cookie sessions are HttpOnly, SameSite=Strict and Secure on HTTPS. The Worker has an approximate 12 requests/minute IP auth limiter. Old API clients may still issue random legacy codes for compatibility; the v1 UI only registers username/password and recommends binding.
- No password-reset email or OAuth is implemented. Avoid password reuse; use a password manager. Public CPU budgets and cost must be verified on the actual Cloudflare account; local Workerd smoke is not a production latency or availability guarantee.

## Upgrade and acceptance

1. Deploy both additive migrations 0003 and 0004 against the existing D1, then deploy the Worker. Do not create a replacement D1.
2. Register a separate test account, save a non-sensitive memory note, and sign in from a second device. Verify the note and training records survive.
3. For an old account, log out, select 旧登录码迁移, enter the original code and choose a username/password. Check original records and memory. Do not share login codes or passwords. Binding retires the original code; it cannot be undone through the UI.
4. Test password change, guest mode and account separation. If the deployed Worker refuses registration due to CPU quota, check Cloudflare logs/account plan before making production claims; do not silently weaken password hashing.
