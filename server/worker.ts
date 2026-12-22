import type { D1Database } from '@cloudflare/workers-types'
import { createApp } from './api.ts'
import type { Inference } from './agent.ts'
import type { Param } from './storage.ts'
type Limiter = { limit(options: { key: string }): Promise<{ success: boolean }> }
export default {
  async fetch(req: Request, env: { DB: D1Database; AUTH_LIMITER: Limiter; COACH_LIMITER?: Limiter; AI?: { run: Inference } }) {
    if (req.method === 'POST' && new URL(req.url).pathname === '/api/auth') {
      const { success } = await env.AUTH_LIMITER.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'unknown' })
      if (!success) return Response.json({ error: '请求过于频繁，请稍后再试' }, { status: 429 })
    }
    if (req.method === 'POST' && new URL(req.url).pathname === '/api/coach' && env.COACH_LIMITER) {
      const { success } = await env.COACH_LIMITER.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'unknown' })
      if (!success) return Response.json({ error: '分析请求过于频繁，请稍后再试' }, { status: 429 })
    }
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
    }, false, [], env.AI && env.COACH_LIMITER ? (model, input) => env.AI!.run(model, input) : undefined)
    return app.fetch(req)
  },
}
