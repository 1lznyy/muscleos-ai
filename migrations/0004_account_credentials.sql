-- Additive, account-owned credentials. Existing account IDs and data stay intact.
CREATE TABLE IF NOT EXISTS account_credentials (
 owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 username TEXT NOT NULL UNIQUE COLLATE NOCASE,
 salt TEXT NOT NULL,
 password_hash TEXT NOT NULL,
 algorithm TEXT NOT NULL
);
