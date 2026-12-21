import type { D1Database } from '@cloudflare/workers-types'
import { createApp } from './api.ts'
import type { Param } from './storage.ts'
export default {
  async fetch(req: Request, env: { DB: D1Database }) {
    const db = env.DB
    const app = createApp({
      async query<T>(sql: string, ...args: Param[]) {
        return (
          await db
            .prepare(sql)
            .bind(...args)
            .all<T>()
        ).results
      },
      async batch(steps) {
        await db.batch(steps.map(([sql, ...args]) => db.prepare(sql).bind(...args)))
      },
    })
    return app.fetch(req)
  },
}
