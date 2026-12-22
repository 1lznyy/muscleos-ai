// @vitest-environment node
import { test, expect } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { createApp } from '../server/api'
import { sqlite } from '../server/sqlite'
import { summarize, dayAt } from '../shared/training'

function service(db: DatabaseSync) {
  return createApp(sqlite(db, () => {}))
}
async function client(db: DatabaseSync, mode = 'register', key = '') {
  const api = service(db)
  const init = await api.request('/api/auth', {
    method: 'POST',
    headers: { 'x-muscle-client': '4' },
    body: JSON.stringify({ mode, key, name: '测试' }),
  })
  const data = await init.json()
  const cookie = init.headers.get('set-cookie')?.split(';')[0] ?? ''
  return {
    cookie,
    init,
    ...data,
    request: (path: string, opts: RequestInit = {}) =>
      api.request(path, {
        ...opts,
        headers: { cookie, 'x-muscle-client': '4', 'x-muscle-owner': data.owner, ...opts.headers },
      }),
  }
}
test('写入后重新创建服务仍可查询，非法输入不会落库', async () => {
  const db = new DatabaseSync(':memory:')
  const app = await client(db)
  const post = (body: string, json = true) =>
    app.request('/api/workouts', {
      method: 'POST',
      headers: json ? { 'Content-Type': 'application/json' } : {},
      body,
    })
  const entry = { exercise: '杠铃卧推', kg: 80, reps: 6, sets: 3 }
  expect((await post('bad', false)).status).toBe(415)
  for (const input of [
    'bad',
    'null',
    ...[
      { kg: -1 },
      { kg: 0.1 },
      { sets: 2.5 },
      { exercise: '未定义' },
      { reps: 0 },
      { reps: 101 },
      { sets: 31 },
      { kg: '80' },
    ].map((p) => JSON.stringify({ ...entry, ...p })),
  ])
    expect((await post(input)).status).toBe(400)
  expect((await post(JSON.stringify(entry))).status).toBe(201)
  const res = await (await client(db, 'login', app.key)).request('/api/workouts')
  expect(await res.json()).toMatchObject({ rows: [{ ...entry, demo: 0 }] })
  db.close()
})
test('每次访客体验彼此隔离，退出清除对应示例', async () => {
  const db = new DatabaseSync(':memory:')
  const a = await client(db, 'guest'),
    b = await client(db, 'guest')
  expect((await (await a.request('/api/workouts')).json()).rows).toHaveLength(17)
  expect((await a.request('/api/auth', { method: 'DELETE' })).status).toBe(200)
  expect((await a.request('/api/auth')).status).toBe(401)
  expect((await (await b.request('/api/workouts')).json()).rows).toHaveLength(17)
  expect(db.prepare('SELECT count(*) AS n FROM entries').get()?.n).toBe(17)
  db.close()
})
test('上海时区跨年和统计范围', () => {
  expect(dayAt(0, Date.parse('2026-12-31T16:00:00Z'))).toBe('2027-01-01')
  const row = { day: '2026-12-26', kg: 80, reps: 6, sets: 3, exercise: '杠铃卧推', id: 1, demo: 0 }
  const data = summarize([row, { ...row, day: '2026-12-25' }], 7, '2027-01-01')
  expect(data).toMatchObject({ total: 1440, active: 1, sets: 3, byGroup: { 胸部: 3, 肩部: 0 } })
})

import { initial, report, validProfile } from '../shared/training'
test('编辑保留日期，删除后不重新创建示例，档案跨重启持久化', async () => {
  const db = new DatabaseSync(':memory:')
  const app = await client(db, 'guest')
  const put = (path: string, data: unknown) =>
    app.request('/api/' + path, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
  const entry = { exercise: '杠铃卧推', kg: 75, reps: 7, sets: 4 }
  expect((await put('workouts/1', null)).status).toBe(400)
  expect((await put('workouts/120', entry)).status).toBe(404)
  const result = await put('workouts/1', entry)
  expect(await result.json()).toMatchObject({ ...entry, day: dayAt(-12), demo: 1 })
  expect((await put('profile', { ...initial, goal: 8 })).status).toBe(400)
  const me = { ...initial, name: '运动员', goal: 4, includeDemo: false }
  expect((await put('profile', me)).status).toBe(200)
  for (let id = 1; id <= 17; id++)
    expect((await app.request('/api/workouts/' + id, { method: 'DELETE' })).status).toBe(200)
  expect((await app.request('/api/workouts/1', { method: 'DELETE' })).status).toBe(404)
  const after = await service(db).request('/api/workouts', { headers: { cookie: app.cookie } })
  expect(await after.json()).toMatchObject({ rows: [], profile: me })
  db.close()
})
test('个人资料校验与周报对比边界', () => {
  expect(validProfile(null)).toBe(false)
  for (const patch of [
    { goal: 2.5 },
    { weight: -1 },
    { height: 300 },
    { name: ' ' },
    { includeDemo: 1 },
  ])
    expect(validProfile({ ...initial, ...patch })).toBe(false)
  const row = { id: 1, day: dayAt(), kg: 75, exercise: '杠铃卧推', reps: 5, sets: 4, demo: 0 }
  const prior = { ...row, day: dayAt(-8) }
  expect(report([], dayAt(), 4)[0]).toContain('还没有')
  expect(report([row], dayAt(), 1)[0]).toContain('达到')
  expect(report([row], dayAt(), 4)[0]).toContain('还差')
  for (const [sets, text] of [
    [3, '增加'],
    [4, '持平'],
    [5, '减少'],
  ] as const)
    expect(report([row, { ...prior, sets }], dayAt(), 4)[1]).toContain(text)
})
test('账号归属、会话、旧标签页写入保护和登录码校验', async () => {
  const db = new DatabaseSync(':memory:')
  const api = service(db)
  expect((await api.request('/api/workouts')).status).toBe(401)
  expect((await api.request('/api/auth', { method: 'POST' })).status).toBe(403)
  expect(
    (await api.request('/api/auth', { headers: { origin: 'https://example.org' } })).status,
  ).toBe(403)
  expect((await client(db, 'missing')).init.status).toBe(400)
  expect((await client(db, 'login', 'invalid')).init.status).toBe(401)
  const a = await client(db),
    b = await client(db)
  expect(a.key).toHaveLength(48)
  const data = { exercise: '杠铃卧推', kg: 80, reps: 6, sets: 3 }
  const write = { headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }
  expect((await a.request('/api/workouts', { ...write, method: 'POST' })).status).toBe(201)
  expect((await (await b.request('/api/workouts')).json()).rows).toHaveLength(0)
  expect((await b.request('/api/workouts/1', { method: 'DELETE' })).status).toBe(404)
  expect((await b.request('/api/workouts/1', { ...write, method: 'PUT' })).status).toBe(404)
  expect(
    (await a.request('/api/profile', { method: 'PUT', headers: { 'x-muscle-owner': b.owner } }))
      .status,
  ).toBe(409)
  expect((await a.request('/api/auth')).status).toBe(200)
  await a.request('/api/auth', { method: 'DELETE' })
  expect((await a.request('/api/workouts')).status).toBe(401)
  expect((await client(db, 'login', a.key)).owner).toBe(a.owner)
  db.close()
})
test('本机旧记录只归入迁移账号，重复启动不重复导入', async () => {
  const db = new DatabaseSync(':memory:')
  db.exec(
    "CREATE TABLE workouts(id INTEGER PRIMARY KEY,day,exercise,kg,reps,sets,demo);INSERT INTO workouts VALUES(1,'2026-12-21','杠铃划船',1,1,1,0)",
  )
  let key = ''
  sqlite(db, (k) => {
    key = k
  })
  const me = await client(db, 'login', key)
  expect((await (await me.request('/api/workouts')).json()).rows).toHaveLength(1)
  expect((await (await (await client(db)).request('/api/workouts')).json()).rows).toHaveLength(0)
  db.close()
})
import {
  template,
  validCycle,
  validDay,
  shift,
  progression,
  epley,
  weightWeeks,
  currentBlock,
  completedSets,
  performance,
} from '../shared/performance'
test('14 天循环、跨年和未来日期限制', () => {
  const start = '2026-12-21'
  const cycle = template(start)
  expect(cycle.days.filter((d) => d.length)).toHaveLength(10)
  expect(validCycle(cycle, start)).toBe(true)
  expect(validCycle({ ...cycle, start: '2026-12-22' }, start)).toBe(false)
  expect(validDay('2026-02-29', start)).toBe(false)
  expect(validDay('2024-02-29', start)).toBe(true)
  expect(currentBlock(start, '2027-01-05')).toEqual({ first: '2027-01-04', index: 1, number: 2 })
  cycle.days[0].push(cycle.days[0][0])
  expect(validCycle(cycle, start)).toBe(false)
})
test('PR、估算和同重量双渐进边界', () => {
  const a = { id: 1, exercise: '杠铃卧推', day: '2026-12-20', sets: 4, kg: 80, reps: 8, demo: 0 }
  const b = { ...a, day: '2026-12-21' }
  const run = (rows: (typeof a)[]) => progression(rows, a.exercise)
  expect(epley(80, 6)).toBe(96)
  expect(epley(90, 1)).toBe(90)
  expect(epley(40, 11)).toBeNull()
  expect(run([])).toContain('没有')
  expect(run([a, b])).toContain('满足加重')
  expect(run([a, { ...b, kg: 82.5 }])).toContain('确认')
  expect(run([a, a])).toContain('确认')
  expect(run([{ ...b, reps: 6 }])).toContain('下一目标')
  expect(
    run([
      { ...a, sets: 3 },
      { ...a, sets: 1, kg: 75 },
    ]),
  ).toContain('暂不判断')
  expect(completedSets(a, [a, { ...a, demo: 1 }, { ...a, kg: 75 }, { ...a, reps: 7 }])).toBe(4)
  expect(
    performance([a, { ...b, kg: 95, reps: 1 }, { ...b, kg: 70, reps: 12 }], a.exercise),
  ).toMatchObject({ max: 95, single: 95, best: 101.3 })
  expect(
    weightWeeks(
      [
        { day: a.day, kg: 80 },
        { day: b.day, kg: 82 },
        { day: '2026-12-14', kg: 84 },
      ],
      b.day,
    ).delta,
  ).toBe(-3)
})
test('周期与体重隔离、同日覆盖、历史补录和非法日期', async () => {
  const db = new DatabaseSync(':memory:')
  const a = await client(db),
    b = await client(db)
  const save = (path: string, data: unknown, method = 'PUT') =>
    a.request('/api/' + path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(data),
    })
  const day = dayAt(-2)
  const plan = template(day)
  expect((await save('cycle', {})).status).toBe(400)
  expect((await save('cycle', plan)).status).toBe(200)
  expect((await save('weight', { day, kg: -1 })).status).toBe(400)
  expect((await save('weight', { day, kg: 84 })).status).toBe(200)
  expect((await save('weight', { day, kg: 83.5 })).status).toBe(200)
  expect((await save('workouts', { ...plan.days[0][0], day: shift(day, 4) }, 'POST')).status).toBe(
    400,
  )
  expect((await save('workouts', { ...plan.days[0][0], day }, 'POST')).status).toBe(201)
  expect(await (await b.request('/api/workouts')).json()).toMatchObject({
    cycle: null,
    weights: [],
    rows: [],
  })
  expect((await b.request('/api/weight/' + day, { method: 'DELETE' })).status).toBe(404)
  expect(await (await a.request('/api/workouts')).json()).toMatchObject({
    cycle: plan,
    weights: [{ day, kg: 83.5 }],
    rows: [{ day }],
  })
  expect((await a.request('/api/weight/' + day, { method: 'DELETE' })).status).toBe(200)
  db.close()
})
import { vi } from 'vitest'
test('本机模型适配和断线处理', async () => {
  const db = new DatabaseSync(':memory:')
  const a = await client(db)
  const api = createApp(
    sqlite(db, () => {}),
    true,
  )
  const ask = () =>
    api.request('/api/coach', {
      method: 'POST',
      headers: { cookie: a.cookie, 'x-muscle-client': '4', 'x-muscle-owner': a.owner },
      body: JSON.stringify({ question: '总结周报' }),
    })
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ models: [{ name: 'qwen2.5:3b' }] }))
      .mockResolvedValueOnce(Response.json({ message: { content: '模拟回答' } }))
      .mockRejectedValueOnce(Error()),
  )
  try {
    expect(await (await ask()).json()).toMatchObject({ answer: '模拟回答' })
    expect(await (await ask()).json()).toMatchObject({ answer: null })
  } finally {
    vi.unstubAllGlobals()
    db.close()
  }
})

test('开发代理允许指定本机来源，其他来源及跨站请求仍拒绝', async () => {
  const db = new DatabaseSync(':memory:')
  const store = sqlite(db, () => {})
  const app = createApp(store, true, ['http://127.0.0.1:5173'])
  const post = (origin: string, site = 'same-origin') => ({
    method: 'POST',
    headers: { origin, 'sec-fetch-site': site, 'x-muscle-client': '4' },
    body: JSON.stringify({ mode: 'guest' }),
  })
  const url = 'http://127.0.0.1:8787/api/auth'
  expect((await app.request(url, post('http://127.0.0.1:5173'))).status).toBe(200)
  expect((await app.request(url, post('https://other.example'))).status).toBe(403)
  expect((await app.request(url, post('http://127.0.0.1:5173', 'cross-site'))).status).toBe(403)
  expect((await createApp(store).request(url, post('http://127.0.0.1:5173'))).status).toBe(403)
  db.close()
})

test('CSV 导入按日期原子写入、同日重复组保留、已有日跳过、独立账号隔离', async () => {
  const db = new DatabaseSync(':memory:')
  const a = await client(db), b = await client(db), guest = await client(db,'guest')
  const entry = { exercise: '悍马机卧推', kg: 40, reps: 10, sets: 1 }
  const payload = { day: dayAt(-1), entries: [entry, entry, { ...entry, reps: 9 }] }
  const send = (c: typeof a, body: unknown) => c.request('/api/workouts/import-day',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
  expect((await send(guest,payload)).status).toBe(403)
  expect((await send(a,{ ...payload, entries: [] })).status).toBe(400)
  expect((await send(a,{ ...payload, entries: [{ ...entry, sets: 2 }] })).status).toBe(400)
  expect(await (await send(a,payload)).json()).toEqual({inserted:3,skipped:false})
  expect(await (await send(a,payload)).json()).toEqual({inserted:0,skipped:true})
  expect((await (await a.request('/api/workouts')).json()).rows).toHaveLength(3)
  expect((await (await b.request('/api/workouts')).json()).rows).toHaveLength(0)
  expect(await (await send(b,payload)).json()).toEqual({inserted:3,skipped:false})
  db.close()
})

import { knowledge } from '../shared/rag'
test('Ollama 安装 BGE-M3 时本机知识检索传入模型，错误时降级',async()=>{
  const db=new DatabaseSync(':memory:')
  try{
    const a=await client(db)
    const api=createApp(sqlite(db,()=>{}),true)
    const request=()=>api.request('/api/coach',{method:'POST',headers:{cookie:a.cookie,'x-muscle-client':'4','x-muscle-owner':a.owner},body:JSON.stringify({question:'多挂点铁'})})
    const models={models:[{name:'qwen2.5:3b'},{name:'bge-m3:latest'}]}
    const mock=vi.fn().mockResolvedValueOnce(Response.json(models)).mockResolvedValueOnce(Response.json({embeddings:[[1,0],...knowledge.map(x=>x.id==='M1'?[1,0]:[0,1])]})).mockResolvedValueOnce(Response.json({message:{content:'[M1]'}}))
      .mockResolvedValueOnce(Response.json(models)).mockResolvedValueOnce(new Response('',{status:503})).mockResolvedValueOnce(Response.json({message:{content:'暂无资料'}}))
    vi.stubGlobal('fetch',mock)
    expect(await (await request()).json()).toMatchObject({knowledgeMethod:'hybrid',passages:[{id:'M1'}]})
    expect(mock.mock.calls[1][0]).toContain('/embed')
    expect(JSON.parse(mock.mock.calls[2][1].body).messages[1].content).toContain('M1')
    expect(await (await request()).json()).toMatchObject({knowledgeMethod:'keyword_fallback',passages:[]})
  }finally{vi.unstubAllGlobals();db.close()}
})

test('账号记忆跨会话、跨服务持久化，清空与版本冲突原子处理',async()=>{
 const db=new DatabaseSync(':memory:')
 try {
  const a=await client(db), b=await client(db,'login',a.key), other=await client(db)
  const get=async (x:typeof a)=>(await x.request('/api/coach/memory')).json()
  const put=(x:typeof a,note:unknown,revision:unknown)=>x.request('/api/coach/memory',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({note,revision,owner:other.owner})})
  expect(await get(a)).toMatchObject({note:'',revision:0})
  expect(await (await put(a,'肩部优先',0)).json()).toMatchObject({note:'肩部优先',revision:1})
  expect(await get(b)).toMatchObject({note:'肩部优先',revision:1})
  expect(await get(other)).toMatchObject({note:'',revision:0})
  expect((await put(b,'过期写入',0)).status).toBe(412)
  const concurrent=await Promise.all([put(a,'设备A',1),put(b,'设备B',1)])
  expect(concurrent.map(x=>x.status).sort()).toEqual([200,412])
  const current=await get(a)
  expect(current.revision).toBe(2)
  expect(await (await put(a,'',2)).json()).toMatchObject({note:'',revision:3})
  expect((await put(b,'不应恢复',2)).status).toBe(412)
  expect(await get(b)).toMatchObject({note:'',revision:3})
  await a.request('/api/auth',{method:'DELETE'})
  expect(await get(await client(db,'login',a.key))).toMatchObject({note:'',revision:3})
 }finally{db.close()}
})
test('记忆接口拒绝未登录、访客、无效格式及伪造账号头',async()=>{
 const db=new DatabaseSync(':memory:')
 try{
  const a=await client(db),guest=await client(db,'guest')
  expect((await service(db).request('/api/coach/memory')).status).toBe(401)
  expect((await guest.request('/api/coach/memory')).status).toBe(403)
  const put=(x:typeof a,body:unknown,headers:Record<string,string>={})=>x.request('/api/coach/memory',{method:'PUT',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)})
  expect((await put(guest,{note:'test',revision:0})).status).toBe(403)
  for(const body of [null,{note:1,revision:0},{note:'x'.repeat(241),revision:0},{note:'x',revision:-1},{note:'x',revision:1.5}])
    expect((await put(a,body)).status).toBe(400)
  expect((await put(a,{note:'x',revision:0},{'x-muscle-owner':guest.owner})).status).toBe(409)
  expect(db.prepare('SELECT count(*) n FROM coach_memory').get()?.n).toBe(0)
 }finally{db.close()}
})
test('新增记忆表迁移可重复执行，旧账户和训练数据保留',async()=>{
 const {readFileSync}=await import('node:fs')
 const db=new DatabaseSync(':memory:')
 try{
  db.exec('PRAGMA foreign_keys=ON')
  db.exec(readFileSync('migrations/0001_accounts.sql','utf8'))
  db.exec(readFileSync('migrations/0002_training.sql','utf8'))
  db.prepare('INSERT INTO accounts(id,profile) VALUES(?,?)').run('existing',JSON.stringify(initial))
  db.prepare('INSERT INTO entries(owner,day,exercise,kg,reps,sets,demo) VALUES(?,?,?,?,?,?,?)').run('existing','2026-12-22','杠铃卧推',80,6,3,0)
  sqlite(db,()=>{});sqlite(db,()=>{})
  expect(db.prepare('SELECT id FROM accounts').get()?.id).toBe('existing')
  expect(db.prepare('SELECT kg FROM entries').get()?.kg).toBe(80)
  expect(db.prepare('SELECT count(*) n FROM coach_memory').get()?.n).toBe(0)
 }finally{db.close()}
})

test('v1 密码注册、大小写用户名、哈希存储、跨设备同步、修改密码及撤销旧会话',async()=>{
 const db=new DatabaseSync(':memory:')
 const api=service(db)
 const auth=(body:unknown)=>api.request('/api/auth',{method:'POST',headers:{'x-muscle-client':'4'},body:JSON.stringify(body)})
 const password='a unique long passphrase!'
 const registration={mode:'password-register',username:'Lift_User',password,name:'训练者'}
 try{
  expect((await auth({...registration,username:'bad name'})).status).toBe(400)
  expect((await auth({...registration,password:'short'})).status).toBe(400)
  expect((await auth({...registration,name:''})).status).toBe(400)
  const res=await auth(registration);expect(res.status).toBe(200)
  const me=await res.json(), cookie=res.headers.get('set-cookie')!.split(';')[0]
  const row=db.prepare('SELECT * FROM account_credentials').get()!
  expect(row.username).toBe('lift_user');expect(row.password_hash).not.toBe(password);expect(String(row.salt)).toHaveLength(32)
  expect((await auth({...registration,username:'lift_user'})).status).toBe(409)
  expect((await auth({mode:'password-login',username:'unknown',password})).status).toBe(401)
  expect((await auth({mode:'password-login',username:'lift_user',password:'wrong long password'})).status).toBe(401)
  const headers={'x-muscle-client':'4','x-muscle-owner':me.owner,cookie,'content-type':'application/json'}
  expect((await api.request('/api/coach/memory',{method:'PUT',headers,body:JSON.stringify({note:'跨设备偏好',revision:0})})).status).toBe(200)
  const second=await auth({mode:'password-login',username:'LIFT_USER',password});expect(second.status).toBe(200)
  expect((await second.json()).owner).toBe(me.owner)
  const otherCookie=second.headers.get('set-cookie')!.split(';')[0]
  expect(await (await api.request('/api/coach/memory',{headers:{cookie:otherCookie}})).json()).toMatchObject({note:'跨设备偏好'})
  expect((await auth({mode:'password-change',username:'lift_user',password,newPassword:password})).status).toBe(400)
  const changed=await auth({mode:'password-change',username:'lift_user',password,newPassword:'another long password!'})
  expect(changed.status).toBe(200)
  expect((await api.request('/api/auth',{headers:{cookie}})).status).toBe(401)
  expect((await api.request('/api/auth',{headers:{cookie:otherCookie}})).status).toBe(401)
  expect((await auth({mode:'password-login',username:'lift_user',password})).status).toBe(401)
  expect((await auth({mode:'password-login',username:'lift_user',password:'another long password!'})).status).toBe(200)
 }finally{db.close()}
},20000)

test('旧登录码绑定原 owner、保留训练和记忆、撤销登录码及会话，拒绝重复迁移',async()=>{
 const db=new DatabaseSync(':memory:')
 try{
  const a=await client(db)
  await a.request('/api/workouts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({exercise:'杠铃卧推',kg:80,reps:6,sets:4})})
  await a.request('/api/coach/memory',{method:'PUT',body:JSON.stringify({note:'旧账号偏好',revision:0})})
  const api=service(db), auth=(body:unknown)=>api.request('/api/auth',{method:'POST',headers:{'x-muscle-client':'4'},body:JSON.stringify(body)})
  const payload={mode:'bind',username:'migration_user',password:'new strong passphrase!',key:a.key}
  expect((await auth({...payload,key:'bad'})).status).toBe(401)
  const results=await Promise.all([auth(payload),auth({...payload,username:'migration_other'})])
  expect(results.map(r=>r.status).sort()).toEqual([200,409])
  const success=results.find(r=>r.ok)!
  expect((await success.json()).owner).toBe(a.owner)
  const cookie=success.headers.get('set-cookie')!.split(';')[0]
  expect((await a.request('/api/auth')).status).toBe(401)
  expect((await client(db,'login',a.key)).init.status).toBe(401)
  expect((await auth({...payload,username:'migration_third'})).status).toBe(401)
  expect(await (await api.request('/api/workouts',{headers:{cookie}})).json()).toMatchObject({rows:[{kg:80,reps:6,sets:4}]})
  expect(await (await api.request('/api/coach/memory',{headers:{cookie}})).json()).toMatchObject({note:'旧账号偏好'})
  expect(db.prepare('SELECT key_hash FROM accounts WHERE id=?').get(a.owner)?.key_hash).toBeNull()
 }finally{db.close()}
},20000)
