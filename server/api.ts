import { retrieve, guidance, hybridRetrieve } from '../shared/rag.ts'
import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { bodyLimit } from 'hono/body-limit'
import { dayAt, exercises, isEntry, initial, validProfile } from '../shared/training.ts'
import { validDay, validCycle } from '../shared/performance.ts'
import { runCoachAgent, cloudKnowledge, reportAgentDiagnostic, AGENT_TIMEOUT_MS, type AgentDiagnostic, type KnowledgeResult, type Inference } from './agent.ts'
import type { Training, Profile } from '../shared/training.ts'
import type { Store, Statement } from './storage.ts'

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
const secret = () => hex(crypto.getRandomValues(new Uint8Array(24)))
// Both account codes and session tokens are generated from 24 random bytes.
async function digest(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))))
}
function samples(id: string): Statement[] {
  const steps: Statement[] = []
  for (const [offset, index, sets, reps] of [
    [-12, 1, 4, 10],
    [-10, 3, 4, 12],
    [-8, 7, 3, 8],
    [-6, 0, 4, 6],
    [-6, 4, 3, 10],
    [-5, 2, 4, 8],
    [-5, 8, 3, 12],
    [-3, 6, 4, 8],
    [-3, 10, 3, 15],
    [-2, 3, 4, 10],
    [-2, 2, 3, 8],
    [0, 5, 4, 12],
    [0, 0, 3, 6],
  ]) {
    const [name, , kg] = exercises[index]
    steps.push([
      'INSERT INTO entries(owner,day,exercise,kg,reps,sets,demo) VALUES(?,?,?,?,?,?,1)',
      id,
      dayAt(offset),
      name,
      kg,
      reps,
      sets,
    ])
  }
  // Older demo sessions enrich the history without changing the two weekly windows.
  for (const [offset, kg, reps] of [
    [-29, 70, 6],
    [-25, 72.5, 6],
    [-20, 75, 7],
    [-15, 77.5, 6],
  ]) {
    steps.push([
      'INSERT INTO entries(owner,day,exercise,kg,reps,sets,demo) VALUES(?,?,?,?,?,4,1)',
      id,
      dayAt(offset),
      '杠铃卧推',
      kg,
      reps,
    ])
  }
  return steps
}
type Identity = { owner: string; guest: boolean }
export function createApp(db: Store, local = false, developmentOrigins: readonly string[] = [], cloud?: Inference) {
  const app = new Hono<{ Variables: { identity: Identity; token: string; cookie: string } }>()
  app.use('/api/*', bodyLimit({ maxSize: 12288 }))
  app.use('/api/*', async (c, next) => {
    c.header('Cache-Control', 'no-store')
    const url = new URL(c.req.url)
    const name = 'muscleos4_' + (url.port || 'web')
    c.set('cookie', name)
    const origin = c.req.header('origin')
    if ((origin && origin !== url.origin && !(local && developmentOrigins.includes(origin))) || c.req.header('sec-fetch-site') === 'cross-site')
      return c.json({ error: '仅支持同源请求' }, 403)
    if (c.req.method !== 'GET' && c.req.header('x-muscle-client') !== '4')
      return c.json({ error: '请刷新页面' }, 403)
    const token = await digest(getCookie(c, name) ?? '')
    c.set('token', token)
    if (c.req.path === '/api/auth' && c.req.method === 'POST') return next()
    const [session] = await db.query<{ owner: string; expires: number | null }>(
      'SELECT s.owner,a.expires FROM sessions s JOIN accounts a ON a.id=s.owner WHERE s.token_hash=? AND s.expires>? AND (a.expires IS NULL OR a.expires>?)',
      token,
      Date.now(),
      Date.now(),
    )
    if (!session) return c.json({ error: '请重新登录' }, 401)
    if (c.req.method !== 'GET' && c.req.header('x-muscle-owner') !== session.owner)
      return c.json({ error: '账号已变更，请刷新' }, 409)
    c.set('identity', { owner: session.owner, guest: session.expires !== null })
    await next()
  })
  app.get('/api/auth', (c) => c.json(c.get('identity')))
  app.post('/api/auth', async (c) => {
    const payload = await c.req.json().catch(() => null)
    const mode = payload?.mode
    if (!['login', 'register', 'guest'].includes(mode)) return c.json({ error: '操作无效' }, 400)
    const guest = mode === 'guest'
    const now = Date.now()
    const seconds = guest ? 7200 : 604800
    const expiry = now + seconds * 1000
    const token = secret()
    const steps: Statement[] = [
      ['DELETE FROM sessions WHERE token_hash=?', c.get('token')],
      ['DELETE FROM sessions WHERE expires<=?', now],
      ['DELETE FROM accounts WHERE expires<=?', now],
    ]
    let owner = crypto.randomUUID() as string
    const key = mode === 'register' ? secret() : null
    if (mode === 'login') {
      const [match] = await db.query<{ id: string }>(
        'SELECT id FROM accounts WHERE key_hash=?',
        await digest(String(payload.key ?? '')),
      )
      if (!match) return c.json({ error: '登录码无效，请确认使用的是同一环境的登录码。' }, 401)
      owner = match.id
    } else {
      const profile = { ...initial, name: guest ? '体验用户' : payload.name, includeDemo: guest }
      if (!validProfile(profile)) return c.json({ error: '请输入 1 至 16 个字符的昵称' }, 400)
      steps.push([
        'INSERT INTO accounts(id,key_hash,profile,expires) VALUES(?,?,?,?)',
        owner,
        key ? await digest(key) : null,
        JSON.stringify(profile),
        guest ? expiry : null,
      ])
      if (guest) steps.push(...samples(owner))
    }
    steps.push([
      'INSERT INTO sessions(token_hash,owner,expires) VALUES(?,?,?)',
      await digest(token),
      owner,
      expiry,
    ])
    await db.batch(steps)
    setCookie(c, c.get('cookie'), token, {
      path: '/',
      maxAge: seconds,
      httpOnly: true,
      sameSite: 'Strict',
      secure: new URL(c.req.url).protocol === 'https:',
    })
    return c.json({ owner, guest, key })
  })
  app.delete('/api/auth', async (c) => {
    const { owner, guest } = c.get('identity')
    await db.batch([
      guest
        ? ['DELETE FROM accounts WHERE id=?', owner]
        : ['DELETE FROM sessions WHERE token_hash=?', c.get('token')],
    ])
    deleteCookie(c, c.get('cookie'), { path: '/' })
    return c.json({ ok: true })
  })
  app.post('/api/coach', async (c) => {
    const body = await c.req.json().catch(() => null)
    if (
      !body ||
      typeof body.question !== 'string' ||
      !body.question.trim() ||
      body.question.length > 400
    )
      return c.json({ error: '问题格式错误' }, 400)
    const memory = typeof body.memory === 'string' ? body.memory.trim().slice(0,240) : ''
    let passages = retrieve(body.question)
    const coachQuestion = memory || passages.length ? JSON.stringify({ currentQuestion: body.question.trim(), userPreferences: memory, passages }) : body.question.trim()
    if (body.cloud === true && cloud) {
      const { owner } = c.get('identity')
      const [account] = await db.query<{ profile: string }>('SELECT profile FROM accounts WHERE id=?', owner)
      const profile: Profile = JSON.parse(account.profile)
      const today = dayAt()
      const rows = await db.query<Training>(
        'SELECT id,day,exercise,kg,reps,sets,demo FROM entries WHERE owner=? AND day>=? AND day<=? AND (demo=0 OR ?=1) ORDER BY day DESC,id DESC',
        owner, dayAt(-59, Date.parse(today)), today, profile.includeDemo ? 1 : 0,
      )
      const context = Array.isArray(body.context) ? body.context.filter((q: unknown): q is string => typeof q === 'string').slice(-2).map((q: string) => q.slice(0,400)) : []
      const diagnostics:AgentDiagnostic[] = []
      let search:KnowledgeResult|undefined
      const report = (event:AgentDiagnostic) => { diagnostics.push(event); reportAgentDiagnostic(event) }
      const result = await runCoachAgent(cloud, coachQuestion, context, rows, today, AGENT_TIMEOUT_MS, passages, report, value=>{search=value})
      if(result) return c.json(result)
      // A failed LLM must not prevent verification/use of the separately opted-in embedding service.
      if(!search && !diagnostics.some(d=>d.stage==='embedding')){
        const start=Date.now()
        search=await cloudKnowledge(cloud,body.question.trim())
        report({stage:'embedding',code:search.method==='hybrid'?'ok':'keyword_fallback',elapsedMs:Date.now()-start})
      }
      search ??= {method:'keyword_fallback',passages}
      const refs=[...new Map([...passages,...search.passages].map(p=>[p.id,p])).values()].slice(0,4)
      return c.json({ answer:null, reason:'cloud_unavailable', passages:refs, knowledgeMethod:search.method, diagnostics })
    }
    if (!local) return c.json({ answer: null })
    try {
      const signal = AbortSignal.timeout(25000)
      const base = 'http://127.0.0.1:11434/api/'
      const models = (await (await fetch(base + 'tags', { signal })).json()) as {
        models: { name: string }[]
      }
      const model = models.models.find(m=>m.name==='qwen2.5:7b')?.name ?? models.models.find(m=>m.name==='qwen2.5:3b')?.name
      if (!model) return c.json({ answer: null })
      let knowledgeMethod='keyword'
      if(models.models.some(m=>m.name==='bge-m3:latest'||m.name==='bge-m3')){
        const result=await hybridRetrieve(body.question,async texts=>{
          const response=await fetch(base+'embed',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:'bge-m3',input:texts}),signal:AbortSignal.timeout(6000)})
          if(!response.ok)throw Error('embedding unavailable')
          return (await response.json() as {embeddings?:unknown}).embeddings
        })
        passages=result.passages
        knowledgeMethod=result.method
      }
      const res = await fetch(base + 'chat', {
        signal,
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          options: { temperature: 0.2, num_predict: 320 },
          messages: [
            {
              role: 'system',
              content:
                '用中文简短回答力量训练问题。只使用给出的统计，不编造数字。不能根据单次记录判断停滞，不得把估算值当作训练目标。区分估算和实测，不做诊断，不提供极限测试或用药建议。你不能操作数据库。'+guidance,
            },
            {
              role: 'user',
              content: JSON.stringify({
                passages,
                统计: body.summary,
                近期提问: body.context,
                问题: body.question,
                用户偏好: memory || undefined,
              }),
            },
          ],
        }),
      })
      if (!res.ok) throw Error()
      const value = (await res.json()) as { message: { content: string } }
      const text = value.message.content.trim()
      return c.json({ answer: text || null, model, provider: 'Ollama', passages, knowledgeMethod })
    } catch {
      return c.json({ answer: null })
    }
  })
  app.put('/api/cycle', async (c) => {
    const plan = await c.req.json().catch(() => null)
    if (!validCycle(plan)) return c.json({ error: '请核对日期、动作与目标' }, 400)
    const clean = {
      phase: plan.phase,
      start: plan.start,
      days: plan.days.map((day) =>
        day.map(({ exercise, kg, sets, reps }) => ({ exercise, kg, sets, reps })),
      ),
    }
    await db.batch([
      [
        'INSERT INTO cycles(owner,plan) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET plan=excluded.plan',
        c.get('identity').owner,
        JSON.stringify(clean),
      ],
    ])
    return c.json(clean)
  })
  app.put('/api/weight', async (c) => {
    const entry = await c.req.json().catch(() => null)
    if (!validDay(entry?.day) || !Number.isFinite(entry.kg) || entry.kg <= 0 || entry.kg > 500)
      return c.json({ error: '请核对体重和日期' }, 400)
    await db.batch([
      [
        'INSERT INTO weigh_ins(owner,day,kg) VALUES(?,?,?) ON CONFLICT(owner,day) DO UPDATE SET kg=excluded.kg',
        c.get('identity').owner,
        entry.day,
        entry.kg,
      ],
    ])
    return c.json({ day: entry.day, kg: entry.kg })
  })
  app.delete('/api/weight/:day', async (c) => {
    const [row] = await db.query(
      'DELETE FROM weigh_ins WHERE owner=? AND day=? RETURNING day',
      c.get('identity').owner,
      c.req.param('day'),
    )
    return c.json({ deleted: !!row }, row ? 200 : 404)
  })
  app.put('/api/profile', async (c) => {
    const profile = await c.req.json().catch(() => null)
    if (!validProfile(profile)) return c.json({ error: '档案格式错误' }, 400)
    const { name, height, weight, goal, includeDemo } = profile
    const clean = { name, height, weight, goal, includeDemo, age: profile.age, sex: profile.sex }
    await db.batch([
      ['UPDATE accounts SET profile=? WHERE id=?', JSON.stringify(clean), c.get('identity').owner],
    ])
    return c.json(clean)
  })
  app.delete('/api/workouts/:id', async (c) => {
    const [row] = await db.query(
      'DELETE FROM entries WHERE owner=? AND id=? RETURNING id',
      c.get('identity').owner,
      c.req.param('id'),
    )
    return c.json({ deleted: !!row }, row ? 200 : 404)
  })
  const fields = 'id,day,exercise,kg,reps,sets,demo'
  app.put('/api/workouts/:id', async (c) => {
    const entry = await c.req.json().catch(() => null)
    if (!isEntry(entry)) return c.json({ error: '格式错误' }, 400)
    const { exercise, kg, reps, sets } = entry
    const [row] = await db.query<object>(
      'UPDATE entries SET exercise=?,kg=?,reps=?,sets=? WHERE owner=? AND id=? RETURNING ' + fields,
      exercise,
      kg,
      reps,
      sets,
      c.get('identity').owner,
      c.req.param('id'),
    )
    return row ? c.json(row) : c.json({ error: '未找到记录' }, 404)
  })
  app.get('/api/workouts', async (c) => {
    const { owner } = c.get('identity')
    const [account] = await db.query<{ profile: string }>(
      'SELECT profile FROM accounts WHERE id=?',
      owner,
    )
    const rows = await db.query(
      'SELECT ' + fields + ' FROM entries WHERE owner=? ORDER BY day DESC,id DESC',
      owner,
    )
    const [cycle] = await db.query<{ plan: string }>('SELECT plan FROM cycles WHERE owner=?', owner)
    const weights = await db.query(
      'SELECT day,kg FROM weigh_ins WHERE owner=? ORDER BY day DESC',
      owner,
    )
    return c.json({
      cycle: cycle ? JSON.parse(cycle.plan) : null,
      weights,
      today: dayAt(),
      cloudCoach: !!cloud,
      profile: JSON.parse(account.profile),
      rows,
      owner,
    })
  })
  // One atomic insert per day; pre-existing personal records are never overwritten.
  app.post('/api/workouts/import-day', async (c) => {
    const { owner, guest } = c.get('identity')
    if (guest) return c.json({ error: '请使用正式账号导入' }, 403)
    const payload = await c.req.json().catch(() => null)
    if (!validDay(payload?.day) || !Array.isArray(payload?.entries) ||
      payload.entries.length < 1 || payload.entries.length > 100 ||
      !payload.entries.every(isEntry) || !payload.entries.every((entry: { sets: number }) => entry.sets === 1))
      return c.json({ error: '导入数据格式错误' }, 400)
    const { day, entries } = payload
    const rows = await db.query<{ id: number }>(
      `INSERT INTO entries(owner,day,exercise,kg,reps,sets,demo)
       SELECT ?,?,json_extract(value,'$.exercise'),json_extract(value,'$.kg'),json_extract(value,'$.reps'),1,0
       FROM json_each(?) WHERE NOT EXISTS (
         SELECT 1 FROM entries WHERE owner=? AND day=? AND demo=0
       ) RETURNING id`,
      owner, day, JSON.stringify(entries), owner, day,
    )
    return c.json({ inserted: rows.length, skipped: rows.length === 0 })
  })
  app.post('/api/workouts', async (c) => {
    if (!c.req.header('content-type')?.startsWith('application/json'))
      return c.json({ error: '需要 JSON' }, 415)
    const entry = await c.req.json().catch(() => null)
    const date = entry?.day ?? dayAt()
    if (!validDay(date)) return c.json({ error: '日期无效' }, 400)
    if (!isEntry(entry)) return c.json({ error: '请检查动作、重量、次数和组数' }, 400)
    const { exercise, kg, reps, sets } = entry
    const [row] = await db.query<object>(
      'INSERT INTO entries(owner,day,exercise,kg,reps,sets,demo) VALUES(?,?,?,?,?,?,0) RETURNING ' +
        fields,
      c.get('identity').owner,
      date,
      exercise,
      kg,
      reps,
      sets,
    )
    return c.json(row, 201)
  })
  return app
}
