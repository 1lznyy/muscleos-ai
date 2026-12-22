-- Account-scoped explicit coach preferences. Empty text is a versioned clear,
-- so a stale device cannot resurrect previously cleared memory.
CREATE TABLE IF NOT EXISTS coach_memory (
 owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 note TEXT NOT NULL CHECK(length(note) <= 240),
 revision INTEGER NOT NULL CHECK(revision > 0),
 updated_at INTEGER NOT NULL
);
