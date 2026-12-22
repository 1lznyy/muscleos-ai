import { expect, test, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { makeRouter, pagePaths, pageIndex } from '../src/router'
import App from '../src/App.vue'
import CoachChat from '../src/CoachChat.vue'
import { initial } from '../shared/training'

test('九个独立路径，未知地址自动进入总览', async () => {
  const router = makeRouter(createMemoryHistory())
  for (const [index,path] of pagePaths.entries()) {
    await router.push(path)
    expect(pageIndex(router.currentRoute.value.path)).toBe(index)
  }
  await router.push('/not-a-page')
  expect(router.currentRoute.value.path).toBe('/dashboard')
  expect(pageIndex('/unknown')).toBe(0)
})
test('直接打开档案正确加载、导航及后退维持页面与数据', async () => {
  const router = makeRouter(createMemoryHistory())
  await router.push('/profile')
  const fetcher = vi.fn().mockResolvedValue(Response.json({today:'2026-12-22',rows:[],profile:{...initial,name:'路由测试'},cloudCoach:true}))
  vi.stubGlobal('fetch',fetcher)
  const scroll = vi.spyOn(window,'scrollTo').mockImplementation(()=>{})
  const w = mount(App,{global:{plugins:[router]},attachTo:document.body})
  try {
    await flushPromises()
    expect((w.get('[name=nickname]').element as HTMLInputElement).value).toBe('路由测试')
    await w.get('nav button:nth-child(5)').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/coach')
    expect(w.get('.coach-cloud').text()).toContain('云端 Agent')
    router.back()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/profile')
    expect(w.get('[name=nickname]')).toBeTruthy()
    expect(fetcher).toHaveBeenCalledTimes(1)
  } finally { w.unmount(); vi.unstubAllGlobals(); scroll.mockRestore() }
})
test('云端开关默认关闭，启用后显示实际工具调用及来源，失败回退', async () => {
  const request = vi.fn().mockResolvedValueOnce(Response.json({answer:'分析结果',provider:'Workers AI',model:'@cf/zai-org/glm-4.7-flash',evidence:[{name:'get_training_volume',label:'训练容量',detail:'近7天 · 1440 kg'}]})).mockResolvedValueOnce(Response.json({answer:null,reason:'cloud_unavailable'}))
  const w = mount(CoachChat,{props:{rows:[],today:'2026-12-22',goal:5,cycle:null,request,cloudAvailable:true}})
  try {
    expect((w.get('input[type=checkbox]').element as HTMLInputElement).checked).toBe(false)
    await w.get('input[type=checkbox]').setValue(true)
    await w.get('.prompts button').trigger('click')
    await flushPromises()
    expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({cloud:true,question:'总结本周容量'})
    expect(JSON.parse(request.mock.calls[0][1].body)).not.toHaveProperty('summary')
    expect(w.text()).toContain('Workers AI · glm-4.7-flash')
    expect(w.get('.agent-trace').text()).toContain('1440 kg')
    await w.get('.prompts button').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('本地规则 · 云端暂不可用')
  } finally { w.unmount() }
})

test('未开启云端时可直接用瓶颈分析，不外发问题',async()=>{
 const request=vi.fn()
 const w=mount(CoachChat,{props:{rows:[],today:'2026-12-22',goal:5,cycle:null,request,cloudAvailable:true}})
 await w.get('.prompts button:last-child').trigger('click')
 expect(w.get('.answer').text()).toContain('0个训练日')
 expect(request).not.toHaveBeenCalled()
 w.unmount()
})

test('教练偏好跨浏览器载入、清空与访客临时记忆',async()=>{
 const store=new Map<string,{note:string;revision:number}>()
 const req=(owner?:string)=>vi.fn(async(path:string,init:RequestInit)=>{
   if(path==='/api/coach/memory'){
     const current=store.get(owner!)??{note:'',revision:0}
     if(init.method==='GET')return Response.json(current)
     const {note,revision}=JSON.parse(String(init.body))
     if(revision!==current.revision)return Response.json({}, {status:412})
     const next={note,revision:revision+1};store.set(owner!,next);return Response.json(next)
   }
   return Response.json({})
 })
 const open=(memoryOwner?:string)=>mount(CoachChat,{props:{memoryOwner,request:req(memoryOwner),rows:[],today:'2026-12-22',goal:4,cycle:null}})
 const a=open('sync-a');await flushPromises()
 await a.get('.memory textarea').setValue('肩部优先')
 await a.get('.save-memory').trigger('click');await flushPromises()
 expect(a.text()).toContain('已同步到账号');a.unmount()
 const b=open('sync-b');await flushPromises();expect(b.get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('');b.unmount()
 localStorage.clear()
 const again=open('sync-a');await flushPromises()
 expect(again.get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('肩部优先')
 await again.get('.clear-memory').trigger('click');await flushPromises();again.unmount()
 const fresh=open('sync-a');await flushPromises();expect(fresh.get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('');fresh.unmount()
 const guest=open();await guest.get('.memory textarea').setValue('短回答')
 await guest.get('.save-memory').trigger('click');expect(guest.text()).toContain('已保存临时记忆');guest.unmount()
 const guest2=open();expect(guest2.get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('');guest2.unmount()
})

test('旧本地偏好只能经显式复制和保存迁移，冲突保留草稿',async()=>{
 const key='muscleos:coach:v1:legacy-sync'
 localStorage.setItem(key,'旧偏好')
 const request=vi.fn(async(_path:string,init:RequestInit)=>init.method==='GET'?Response.json({note:'其他设备偏好',revision:2}):Response.json({}, {status:412}))
 const w=mount(CoachChat,{props:{memoryOwner:'legacy-sync',request,rows:[],today:'2026-12-22',goal:4,cycle:null}})
 await flushPromises()
 expect(w.get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('其他设备偏好')
 expect(request).toHaveBeenCalledTimes(1)
 await w.get('.import-memory').trigger('click');expect(w.get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('旧偏好')
 await w.get('.save-memory').trigger('click');await flushPromises()
 expect(w.text()).toContain('其他设备已修改')
 expect(w.get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('旧偏好')
 expect(localStorage.getItem(key)).toBe('旧偏好')
 expect(w.get<HTMLButtonElement>('.save-memory').element.disabled).toBe(true)
 await w.get('.reload-memory').trigger('click');await flushPromises()
 expect(w.get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('其他设备偏好')
 w.unmount();localStorage.removeItem(key)
})
test('保存网络异常不声称成功，禁止未知版本覆盖',async()=>{
 const request=vi.fn().mockResolvedValueOnce(Response.json({note:'',revision:0})).mockRejectedValueOnce(Error('offline'))
 const w=mount(CoachChat,{props:{memoryOwner:'offline-sync',request,rows:[],today:'2026-12-22',goal:4,cycle:null}})
 await flushPromises();await w.get('.memory textarea').setValue('草稿')
 await w.get('.save-memory').trigger('click');await flushPromises()
 expect(w.text()).toContain('保存状态未知')
 expect(w.get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('草稿')
 expect(w.get<HTMLButtonElement>('.save-memory').element.disabled).toBe(true)
 w.unmount()
})

test('fallback UI exposes vector retrieval without falsely claiming model generation',async()=>{
 const request=vi.fn().mockResolvedValue(Response.json({answer:null,reason:'cloud_unavailable',knowledgeMethod:'hybrid',passages:[{id:'R1',title:'力竭',text:'参考资料',source:'https://pubmed.ncbi.nlm.nih.gov/33497853/',hit:'向量余弦 0.900'}],diagnostics:[{stage:'routing',code:'provider_error',elapsedMs:123},{stage:'embedding',code:'ok',elapsedMs:456}]}))
 const w=mount(CoachChat,{props:{rows:[],today:'2026-12-22',goal:5,cycle:null,request,cloudAvailable:true}})
 try{
  await w.get('input[type=checkbox]').setValue(true)
  await w.get('[name=question]').setValue('卧推要力竭吗')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.get('.agent-diagnostic').text()).toContain('模型选工具：服务异常')
  expect(w.get('.agent-diagnostic').text()).toContain('向量检索：成功')
  expect(w.get('.refs summary').text()).toContain('向量 + 关键词')
  expect(w.get('.refs summary').text()).toContain('本地参考')
  expect(w.text()).toContain('未使用模型回答')
 }finally{w.unmount()}
})
