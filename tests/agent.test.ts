// @vitest-environment node
import { expect, test, vi } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { createApp } from '../server/api'
import { sqlite } from '../server/sqlite'
import { executeCoachTool, runCoachAgent, CLOUD_MODEL } from '../server/agent'
import { dayAt, initial, type Training } from '../shared/training'

const today = '2026-12-22'
const row: Training = { day: today, exercise: '杠铃卧推', kg:80, reps:6, sets:3, demo:0, id:1 }
const call = (name='get_training_volume', args='{"days":7}', id='one') => ({ id, type:'function', function:{ name, arguments:args } })
const completion = (message: Record<string,unknown>) => ({ choices:[{message}] })
const model = (calls = [call()]) => vi.fn().mockResolvedValueOnce(completion({tool_calls:calls})).mockResolvedValueOnce(completion({content:'近7天训练容量 1440 kg。'}))

test('工具确定性结果：容量、前周期、肌群、力量、历史与空记录', () => {
  const rows = [row,{...row,day:'2026-12-15',id:2,kg:70,demo:1}, {...row,day:'2026-12-23',id:3,kg:600}]
  expect(executeCoachTool('get_training_volume',{days:7},rows,today).data).toMatchObject({totalKg:1440,previousKg:1260,deltaKg:180,example:false,previousIncludesExamples:true})
  expect(executeCoachTool('get_muscle_volume',{days:7},rows,today).data).toMatchObject({distribution:[{group:'胸部',sets:3,kg:1440},...['背部','肩部','腿部','手臂','核心'].map(group=>({group,sets:0,kg:0}))]})
  expect(executeCoachTool('get_strength_trend',{exercise:'杠铃卧推'},rows,today).data).toMatchObject({maxKg:80,estimated1RMKg:96,trainingDays:1,measuredSingleKg:null,example:false})
  expect(executeCoachTool('get_training_history',{exercise:'杠铃卧推'},rows,today).data).toMatchObject({entries:[{day:today,kg:80,reps:6,sets:3}]})
  expect(executeCoachTool('get_strength_trend',{exercise:'杠铃深蹲'},rows,today).data).toMatchObject({maxKg:null,estimated1RMKg:null,trainingDays:0})
  expect(executeCoachTool('get_training_history',{exercise:'杠铃卧推'},[rows[1]],today).data).toMatchObject({example:true})
})
test('只执行白名单及严格参数，不允许增加字段、数据库操作或无效日期', () => {
  for(const [name,args] of [['delete_workout',{}],['get_training_volume',{days:99}],['get_training_volume',{days:7,owner:'other'}],['get_strength_trend',{exercise:'未知'}],['get_strength_trend',{exercise:5}],['get_training_volume',null],['get_training_volume',[]]] as const)
    expect(()=>executeCoachTool(name,args,[row],today)).toThrow()
})
test('模型实际选择多工具，匹配调用ID并将真实工具结果返回给第二轮推理', async () => {
  const run = model([call(),call('get_strength_trend','{"exercise":"杠铃卧推"}','two')])
  const r = await runCoachAgent(run,'本周和卧推呢',[],[row],today)
  expect(r).toMatchObject({provider:'Workers AI',model:CLOUD_MODEL,evidence:[{name:'get_training_volume'},{name:'get_strength_trend'}]})
  expect(run).toHaveBeenCalledTimes(2)
  expect(run.mock.calls[0][1].tool_choice).toBe('required')
  const next = run.mock.calls[1][1]
  expect(next.tool_choice).toBe('none')
  expect(next.messages.filter((m:any)=>m.role==='tool').map((m:any)=>m.tool_call_id)).toEqual(['one','two'])
  expect(JSON.parse(next.messages.find((m:any)=>m.role==='tool').content).totalKg).toBe(1440)
})
test('未知工具、异常参数、缺少工具、重复ID、无答案和额外调用均安全回退', async () => {
  for(const calls of [[], [call('delete_workout')],[call('get_training_volume','not-json')],[call(),call()], Array.from({length:4},(_,i)=>call('get_training_volume','{"days":7}',String(i)))]) {
    const run = model(calls)
    expect(await runCoachAgent(run,'测试',[],[row],today)).toBeNull()
    expect(run).toHaveBeenCalledTimes(1)
  }
  for(const response of [{},completion({content:''}), completion({tool_calls:[call()],content:'不应返回'})]) {
    const run = vi.fn().mockResolvedValueOnce(completion({tool_calls:[call()]})).mockResolvedValueOnce(response)
    expect(await runCoachAgent(run,'测试',[],[row],today)).toBeNull()
  }
  expect(await runCoachAgent(vi.fn().mockRejectedValue(Error('offline')),'测试',[],[row],today)).toBeNull()
})
test('超时返回空结果，迟到的首次推理不会启动第二轮', async () => {
  const run = vi.fn(async()=>{await new Promise(r=>setTimeout(r,30));return completion({tool_calls:[call()]})})
  expect(await runCoachAgent(run,'测试',[],[row],today,5)).toBeNull()
  await new Promise(r=>setTimeout(r,40))
  expect(run).toHaveBeenCalledTimes(1)
})
test('云端 API 需要登录和显式同意，数据按会话隔离，忽略客户端伪造统计', async () => {
  const db = new DatabaseSync(':memory:')
  try {
    const run = model()
    const app = createApp(sqlite(db,()=>{}),false,[],run)
    async function register() {
      const res = await app.request('/api/auth',{method:'POST',headers:{'x-muscle-client':'4'},body:JSON.stringify({mode:'register',name:'隐私昵称'})})
      const { owner } = await res.json()
      const headers = { cookie:res.headers.get('set-cookie')!.split(';')[0], 'x-muscle-client':'4','x-muscle-owner':owner, 'content-type':'application/json' }
      return (path:string,body:unknown,method='POST') => app.request(path,{method,headers,body:JSON.stringify(body)})
    }
    const a = await register(), b = await register()
    await a('/api/workouts',{exercise:'杠铃卧推',kg:80,reps:6,sets:3})
    await b('/api/workouts',{exercise:'杠铃卧推',kg:600,reps:10,sets:10})
    expect((await app.request('/api/coach',{method:'POST',headers:{'x-muscle-client':'4'},body:JSON.stringify({cloud:true,question:'容量'})})).status).toBe(401)
    expect(await (await a('/api/coach',{question:'容量'})).json()).toEqual({answer:null})
    expect(run).not.toHaveBeenCalled()
    expect(await (await a('/api/coach',{question:'容量',cloud:true,summary:{total:999999},context:['上次','本次']})).json()).toMatchObject({provider:'Workers AI'})
    const sent = run.mock.calls[1][1].messages
    expect(JSON.stringify(sent)).toContain('训练容量')
    expect(JSON.parse(sent.at(-1).content).totalKg).toBe(1440)
    expect(JSON.stringify(sent)).not.toContain('隐私昵称')
    expect(JSON.stringify(sent)).not.toContain('999999')
    expect(db.prepare('SELECT COUNT(*) AS n FROM entries').get()?.n).toBe(2)
  } finally { db.close() }
})

import { analyzePlateau } from '../shared/plateau'
const bench = (day:string, kg:number, reps=6, demo=0) => ({...row,day,kg,reps,demo})
const three = [bench(today,82.5),bench('2026-12-15',80),bench('2026-12-08',80)]
test('瓶颈工具按独立日期取同次数最高重量，过滤未来和过期记录',()=>{
 const rows=[...three,bench(today,70),bench(today,100,1),bench('2026-12-23',120),bench('2026-11-22',60)]
 expect(executeCoachTool('analyze_plateau',{exercise:row.exercise},rows,today).data).toMatchObject({status:'up',kg:[80,80,82.5],reps:6,deltaKg:2.5})
})
test('同日多组不能补足天数，个人与示例隔离',()=>{
 const demo=three.map(r=>({...r,demo:1}))
 expect(analyzePlateau([...demo,row,row],row.exercise,today)).toMatchObject({status:'insufficient',days:[today],example:false})
 expect(analyzePlateau(demo,row.exercise,today)).toMatchObject({example:true,status:'up'})
 expect(analyzePlateau(three,'杠铃深蹲',today).days).toHaveLength(0)
})
test('首尾持平、下降、没有相同次数分别呈现',()=>{
 for(const [kg,reps,status] of [[80,6,'unchanged'],[75,6,'down'],[100,1,'incomparable']] as const){
   expect(analyzePlateau([...three.slice(1),bench(today,kg,reps)],row.exercise,today).status).toBe(status)
 }
})
test('模型可选择第五个工具，回传可核对的逐日证据',async()=>{
 const run=model([call('analyze_plateau','{"exercise":"杠铃卧推"}')])
 const result=await runCoachAgent(run,'卧推遇到瓶颈了吗？',[],three,today)
 expect(result?.evidence[0].detail).toContain('82.5 kg')
 expect(JSON.parse(run.mock.calls[1][1].messages.at(-1).content).deltaKg).toBe(2.5)
})

import {EMBEDDING_MODEL} from '../server/agent'
import {knowledge} from '../shared/rag'
test('模型自主选择知识检索及训练工具，BGE 请求结果进入模型上下文',async()=>{
 const search=call('search_knowledge',JSON.stringify({query:'多挂点铁'}),'kb')
 const run=vi.fn().mockResolvedValueOnce(completion({tool_calls:[search,call()]}))
  .mockResolvedValueOnce({data:[[1,0],...knowledge.map(x=>x.id==='M1'?[1,0]:[0,1])]})
  .mockResolvedValueOnce(completion({content:'参见 [M1]，本周容量 1440 kg。'}))
 const result=await runCoachAgent(run,'多挂点铁',[],[row],today)
 expect(run.mock.calls[1][0]).toBe(EMBEDDING_MODEL)
 expect(run.mock.calls[1][1].text).toHaveLength(knowledge.length+1)
 expect(result).toMatchObject({knowledgeMethod:'hybrid',passages:[{id:'M1'}],evidence:[{name:'search_knowledge'},{name:'get_training_volume'}]})
 expect(run.mock.calls[2][1].messages.filter((x:any)=>x.role==='tool').map((x:any)=>x.tool_call_id)).toEqual(['kb','one'])
})
test('检索工具非法参数及重复调用拒绝',async()=>{
 for(const args of ['{}','null','[]','{"query":""}','{"query":"xx","owner":"other"}',JSON.stringify({query:'a'.repeat(241)})]){
   const run=model([call('search_knowledge',args)])
   expect(await runCoachAgent(run,'知识',[],[],today)).toBeNull()
 }
 const run=vi.fn().mockResolvedValueOnce(completion({tool_calls:[call('search_knowledge','{"query":"力竭"}','kb1'),call('search_knowledge','{"query":"力竭"}','kb2')]})).mockResolvedValueOnce({})
 expect(await runCoachAgent(run,'知识',[],[],today)).toBeNull()
})

test('cloud model disables thinking and reports stage without leaking provider text',async()=>{
 const diagnostics=vi.fn()
 const run=vi.fn().mockRejectedValue(Object.assign(Error('secret provider payload'),{status:429}))
 expect(await runCoachAgent(run,'private question',[],[row],today,25000,[],diagnostics)).toBeNull()
 expect(run.mock.calls[0][1].chat_template_kwargs).toEqual({enable_thinking:false})
 expect(diagnostics).toHaveBeenCalledWith(expect.objectContaining({stage:'routing',code:'provider_error',status:429}))
 expect(JSON.stringify(diagnostics.mock.calls)).not.toContain('secret provider payload')
 expect(JSON.stringify(diagnostics.mock.calls)).not.toContain('private question')
})
test('diagnostic distinguishes malformed responses and invalid tool arguments',async()=>{
 for(const [response,stage,code] of [[{},'routing','invalid_response'],[completion({tool_calls:[call('unknown')]}),'tools','invalid_tool']] as const){
  const diagnostics=vi.fn()
  expect(await runCoachAgent(vi.fn().mockResolvedValue(response),'test',[],[row],today,25000,[],diagnostics)).toBeNull()
  expect(diagnostics.mock.calls.at(-1)?.[0]).toMatchObject({stage,code})
 }
})
test('valid vector response survives final generation failure and is reported',async()=>{
 const onKnowledge=vi.fn(),diagnostics=vi.fn()
 const search=call('search_knowledge',JSON.stringify({query:'多挂点铁'}),'kb')
 const run=vi.fn().mockResolvedValueOnce(completion({tool_calls:[search]}))
  .mockResolvedValueOnce({response:[[1,0],...knowledge.map(x=>x.id==='M1'?[1,0]:[0,1])]})
  .mockRejectedValueOnce(Error('provider down'))
 expect(await runCoachAgent(run,'多挂点铁',[],[],today,25000,[],diagnostics,onKnowledge)).toBeNull()
 expect(onKnowledge).toHaveBeenCalledWith(expect.objectContaining({method:'hybrid',passages:[expect.objectContaining({id:'M1'})]}))
 expect(diagnostics.mock.calls.at(-1)?.[0]).toMatchObject({stage:'answer',code:'provider_error'})
 expect(run).toHaveBeenCalledTimes(3)
})
test('authenticated cloud failure still runs one independent embedding and returns sanitized diagnostics',async()=>{
 const db=new DatabaseSync(':memory:')
 const log=vi.spyOn(console,'info').mockImplementation(()=>{})
 try{
  const run=vi.fn().mockRejectedValueOnce(Object.assign(Error('private provider detail'),{status:503}))
    .mockResolvedValueOnce({data:[[1,0],...knowledge.map(x=>x.id==='M1'?[1,0]:[0,1])]})
  const app=createApp(sqlite(db,()=>{}),false,[],run)
  const auth=await app.request('/api/auth',{method:'POST',headers:{'x-muscle-client':'4'},body:JSON.stringify({mode:'register',name:'secret name'})})
  const {owner}=await auth.json()
  const headers={cookie:auth.headers.get('set-cookie')!.split(';')[0],'x-muscle-client':'4','x-muscle-owner':owner,'content-type':'application/json'}
  const resp=await app.request('/api/coach',{method:'POST',headers,body:JSON.stringify({cloud:true,question:'多挂点铁'})})
  const result=await resp.json()
  expect(result).toMatchObject({answer:null,reason:'cloud_unavailable',knowledgeMethod:'hybrid',passages:[{id:'M1'}],diagnostics:[{stage:'routing',code:'provider_error',status:503},{stage:'embedding',code:'ok'}]})
  expect(run).toHaveBeenCalledTimes(2)
  expect(run.mock.calls[1][0]).toBe(EMBEDDING_MODEL)
  expect(JSON.stringify(result)).not.toContain('private provider detail')
  expect(JSON.stringify(log.mock.calls)).not.toContain('多挂点铁')
 }finally{log.mockRestore();db.close()}
})
test('正式账号模型只使用服务端已保存偏好，跨账号与访客独立',async()=>{
 const db=new DatabaseSync(':memory:')
 try{
  const run=vi.fn(async(_model:string,input:Record<string,unknown>)=>input.tool_choice==='required'?completion({tool_calls:[call()]}):completion({content:'核对完成'}))
  const app=createApp(sqlite(db,()=>{}),false,[],run)
  async function open(mode='register',key=''){
   const result=await app.request('/api/auth',{method:'POST',headers:{'x-muscle-client':'4'},body:JSON.stringify({mode,key,name:'测试'})})
   const data=await result.json()
   const headers={cookie:result.headers.get('set-cookie')!.split(';')[0],'x-muscle-client':'4','x-muscle-owner':data.owner,'content-type':'application/json'}
   return {key:data.key,request:(path:string,body:unknown,method='POST')=>app.request(path,{method,headers,body:JSON.stringify(body)})}
  }
  const a=await open(), b=await open(), guest=await open('guest')
  await a.request('/api/coach/memory',{note:'肩部优先记忆',revision:0},'PUT')
  const second=await open('login',a.key)
  await second.request('/api/coach',{question:'分析本周',cloud:true,memory:'伪造过期偏好'})
  expect(JSON.stringify(run.mock.calls[0][1])).toContain('肩部优先记忆')
  expect(JSON.stringify(run.mock.calls[0][1])).not.toContain('伪造过期偏好')
  await b.request('/api/coach',{question:'分析本周',cloud:true})
  expect(JSON.stringify(run.mock.calls[2][1])).not.toContain('肩部优先记忆')
  await a.request('/api/coach/memory',{note:'',revision:1},'PUT')
  await second.request('/api/coach',{question:'分析本周',cloud:true,memory:'肩部优先记忆'})
  expect(JSON.stringify(run.mock.calls[4][1])).not.toContain('肩部优先记忆')
  await guest.request('/api/coach',{question:'分析本周',cloud:true,memory:'访客临时偏好'})
  expect(JSON.stringify(run.mock.calls[6][1])).toContain('访客临时偏好')
  expect(db.prepare('SELECT count(*) n FROM coach_memory').get()?.n).toBe(1)
 }finally{db.close()}
})
