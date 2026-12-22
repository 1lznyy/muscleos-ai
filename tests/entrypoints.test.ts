// @vitest-environment node
import { test, expect, vi } from 'vitest'
import { anteriorData, posteriorData } from '../src/geometry'
const mocks = vi.hoisted(() => {
  const app = { get: vi.fn(), fetch: vi.fn(async () => new Response('ok')) }
  return { app, createApp: vi.fn((_storage: unknown, ..._options: unknown[]) => app), mkdir: vi.fn(), serve: vi.fn((_options, cb) => cb()), exec: vi.fn((_file, _args, cb) => cb()), staticFile: vi.fn(() => () => {}) }
})
vi.mock('node:fs', () => ({ mkdirSync: mocks.mkdir }))
vi.mock('node:child_process', () => ({ execFile: mocks.exec }))
vi.mock('@hono/node-server', () => ({ serve: mocks.serve }))
vi.mock('@hono/node-server/serve-static', () => ({ serveStatic: mocks.staticFile }))
vi.mock('../server/sqlite.ts', () => ({ localStore: vi.fn(() => ({})) }))
vi.mock('../server/api.ts', () => ({ createApp: mocks.createApp }))
test('SVG geometry has usable front and back polygons', () => {
  for (const view of [anteriorData, posteriorData]) {
    expect(view.length).toBeGreaterThan(0)
    for (const shape of view) {
      expect(shape.muscle).toBeTruthy()
      expect(shape.svgPoints.length).toBeGreaterThan(0)
    }
  }
})
test('local bootstrap binds loopback and registers static assets', async () => {
  await import('../server/local')
  expect(mocks.mkdir).toHaveBeenCalledWith('data', { recursive: true })
  expect(mocks.serve).toHaveBeenCalledWith(expect.objectContaining({ hostname: '127.0.0.1', port: 5187 }), expect.any(Function))
  expect(mocks.app.get).toHaveBeenCalledWith('/assets/*', expect.any(Function))
})
test('API bootstrap binds loopback on its own port', async () => {
  await import('../server/main')
  expect(mocks.serve).toHaveBeenCalledWith(expect.objectContaining({ hostname: '127.0.0.1', port: 8787 }), expect.any(Function))
})
test('Worker rate limits authentication and adapts D1 queries and batches', async () => {
  const worker = (await import('../server/worker')).default
  const bound = { all: vi.fn(async () => ({ results: [{ id: 1 }] })) }
  const stmt = { bind: vi.fn(() => bound) }
  const db = { prepare: vi.fn(() => stmt), batch: vi.fn(async () => []) }
  const limiter = { limit: vi.fn(async () => ({ success: false })) }
  const env = { DB: db, AUTH_LIMITER: limiter } as any
  const denied = await worker.fetch(new Request('https://example.test/api/auth', { method: 'POST', headers: { 'CF-Connecting-IP': '203.0.113.1' } }), env)
  expect(denied.status).toBe(429)
  expect(limiter.limit).toHaveBeenCalledWith({ key: '203.0.113.1' })
  expect(db.prepare).not.toHaveBeenCalled()
  const response = await worker.fetch(new Request('https://example.test/api/workouts'), env)
  expect(response.status).toBe(200)
  const storage = mocks.createApp.mock.calls.at(-1)![0] as any
  expect(await storage.query('SELECT ?', 7)).toEqual([{ id: 1 }])
  expect(stmt.bind).toHaveBeenCalledWith(7)
  await storage.batch([['UPDATE t SET x=?', 9]])
  expect(db.batch).toHaveBeenCalledWith([bound])
  expect(stmt.bind).toHaveBeenCalledWith(9)
})

test('local bootstrap opens Explorer only on Windows', async () => {
  const platform = process.platform
  try {
    for (const os of ['win32', 'linux']) {
      Object.defineProperty(process, 'platform', { value: os, configurable: true })
      vi.resetModules()
      mocks.exec.mockClear()
      await import('../server/local')
      if (os === 'win32') expect(mocks.exec).toHaveBeenCalledWith('explorer.exe', ['http://127.0.0.1:5187/'], expect.any(Function))
      else expect(mocks.exec).not.toHaveBeenCalled()
    }
  } finally {
    Object.defineProperty(process, 'platform', { value: platform, configurable: true })
  }
})



test('Worker limits AI requests separately and injects provider only with AI and limiter', async () => {
  const worker = (await import('../server/worker')).default
  const db = { prepare: vi.fn(), batch: vi.fn() }
  const auth = { limit: vi.fn(async()=>({success:true})) }
  const coach = { limit: vi.fn().mockResolvedValueOnce({success:false}).mockResolvedValue({success:true}) }
  const ai = { run: vi.fn(async()=>({choices:[]})) }
  const env = { DB:db, AUTH_LIMITER:auth, COACH_LIMITER:coach, AI:ai } as any
  const req = () => new Request('https://example.test/api/coach',{method:'POST'})
  expect((await worker.fetch(req(),env)).status).toBe(429)
  expect(coach.limit).toHaveBeenCalledWith({key:'unknown'})
  expect(auth.limit).not.toHaveBeenCalled()
  expect((await worker.fetch(req(),env)).status).toBe(200)
  const provider = mocks.createApp.mock.calls.at(-1)![3] as (m:string,i:Record<string,unknown>)=>Promise<unknown>
  expect(await provider('model',{messages:[]})).toEqual({choices:[]})
  expect(ai.run).toHaveBeenCalledWith('model',{messages:[]})
  await worker.fetch(new Request('https://example.test/api/auth',{method:'POST'}),env)
  expect(auth.limit).toHaveBeenCalledWith({key:'unknown'})
  await worker.fetch(req(),{...env,COACH_LIMITER:undefined})
  expect(mocks.createApp.mock.calls.at(-1)![3]).toBeUndefined()
})
