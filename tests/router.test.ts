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

test('教练偏好按账号保存、清空，访客不持久化',async()=>{
  const request=vi.fn(async()=>new Response('{}'))
  const open=(memoryOwner?:string)=>mount(CoachChat,{props:{memoryOwner,request,rows:[],today:'2026-12-22',goal:4,cycle:null}})
  const a=open('a')
  await a.get('.memory textarea').setValue('肩部优先')
  await a.get('.memory button').trigger('click')
  a.unmount()
  expect(open('b').get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('')
  const again=open('a')
  await again.get('.prompts button').trigger('click')
  expect(JSON.parse((request.mock.calls[0] as unknown as [string,RequestInit])[1].body as string).memory).toBe('肩部优先')
  await again.get('.memory button:last-of-type').trigger('click')
  expect(open('a').get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('')
  const guest=open()
  await guest.get('.memory textarea').setValue('短回答')
  await guest.get('.memory button').trigger('click')
  expect(open().get<HTMLTextAreaElement>('.memory textarea').element.value).toBe('')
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
