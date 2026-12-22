import { readFileSync, writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomBytes } from 'node:crypto'
import type { Store, Param } from './storage.ts'
import { initial } from '../shared/training.ts'

export function sqlite(db: DatabaseSync, writeKey: (key: string) => void): Store {
  db.exec('PRAGMA foreign_keys=ON')
  db.exec(readFileSync('migrations/0001_accounts.sql', 'utf8'))
  db.exec(readFileSync('migrations/0002_training.sql','utf8'))
  db.exec(readFileSync('migrations/0003_coach_memory.sql','utf8'))
  db.exec(readFileSync('migrations/0004_account_credentials.sql','utf8'))
  function transact(fn: () => void) {
    db.exec('BEGIN IMMEDIATE')
    try {
      fn()
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  // Legacy tables exist only in local Step 2/3 database copies.
  const hasTable = (name: string) =>
    db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name)
  if (hasTable('workouts')) {
    const key = randomBytes(24).toString('hex')
    const legacy = hasTable('settings')
      ? db.prepare("SELECT value FROM settings WHERE key='profile'").get()?.value
      : undefined
    transact(() => {
      db.prepare("INSERT INTO accounts(id,key_hash,profile) VALUES('legacy',?,?)").run(
        createHash('sha256').update(key).digest('hex'),
        String(legacy ?? JSON.stringify(initial)),
      )
      db.exec(
        "INSERT INTO entries(owner,day,exercise,kg,reps,sets,demo) SELECT 'legacy',day,exercise,kg,reps,sets,demo FROM workouts ORDER BY id",
      )
      db.exec('ALTER TABLE workouts RENAME TO archived_workouts')
      writeKey(key)
    })
  }
  return {
    async query<T>(sql: string, ...args: Param[]) {
      return db.prepare(sql).all(...args) as T[]
    },
    async batch(steps) {
      transact(() => {
        for (const [sql, ...args] of steps) db.prepare(sql).run(...args)
      })
    },
  }
}
export function localStore() {
  return sqlite(new DatabaseSync('data/muscleos.sqlite'), (key) => {
    writeFileSync('data/Step3-Key.txt', key, { flag: 'wx', mode: 0o600 })
    console.log('Step 3 migrated. Private sign-in key saved to data/Step3-Key.txt.')
  })
}
