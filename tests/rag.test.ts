import {test, expect, vi} from 'vitest'
import {mount,flushPromises} from '@vue/test-utils'
import {retrieve} from '../shared/rag'
import CoachChat from '../src/CoachChat.vue'
test.each([['每组练到力竭吗','R1'],['每周练几次','R2'],['胸肌多少组','R3'],['加片吗','M1'],['平台期','M2'],['e1RM','M3'],['总吨位','M4'],['上周期','M5']])('%s 优先命中 %s',(q,id)=>{
 expect(retrieve(q)[0].id).toBe(id)
})
test('无关问题不引用，混合问题最多两条',()=>{
 expect(retrieve('今天下雨吗')).toEqual([])
 expect(retrieve('卧推每组都要力竭吗？怎么判断能加重？').map(x=>x.id)).toEqual(['R1','M1'])
 expect(retrieve('力竭 频率 加重')).toHaveLength(2)
})
test('离线展示摘要，反馈需审核，账号独立',async()=>{
 const open=(memoryOwner:string)=>mount(CoachChat,{props:{request:async()=>new Response('{}'),memoryOwner,today:'2026-12-22',goal:4,rows:[],cycle:null}})
 const w=open('test1')
 await w.get('[name=question]').setValue('卧推要力竭吗')
 await w.get('form').trigger('submit')
 await flushPromises()
 expect(w.get('.answer').text()).toContain('[R1]')
 await w.get('.rate').trigger('click')
 expect(open('test2').find('.samples details').exists()).toBe(false)
 const a=open('test1')
 await a.get('.samples > button').trigger('click')
 expect(a.text()).toContain('请先检查')
 await a.get('.samples input').setValue(true)
 const make=vi.fn(()=> 'blob:x')
 Object.defineProperty(URL,'createObjectURL',{value:make,configurable:true})
 vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{})
 await a.get('.samples > button').trigger('click')
 expect(make).toHaveBeenCalledOnce()
 await a.get('.samples details button').trigger('click')
 expect(open('test1').find('.samples details').exists()).toBe(false)
 vi.restoreAllMocks()
})

import {hybridRetrieve,vectorSearch,knowledge} from '../shared/rag'
// Synthetic vectors exercise ranking mechanically, independent of network/model.
const vectors=[ [1,0], ...knowledge.map(x=>x.id==='M1'?[1,0]:x.id==='M2'?[0.7,0.7]:[0,1]) ]
test('向量索引计算余弦排序、保留来源；混合检索优先显式关键词',async()=>{
 expect(vectorSearch(vectors).map(x=>x.id)).toEqual(['M1','M2'])
 const embed=vi.fn(async()=>vectors)
 const result=await hybridRetrieve('多挂点铁',embed)
 expect(result.method).toBe('hybrid')
 expect(result.passages[0]).toMatchObject({id:'M1',source:'performance.ts'})
 expect(embed.mock.calls).toHaveLength(1)
 expect(await hybridRetrieve('力竭',embed)).toMatchObject({method:'hybrid',passages:[{id:'R1'},{id:'M1'}]})
})
test('无相似段落、错误形状、零向量和服务故障回退',async()=>{
 expect(vectorSearch([[1,0],...knowledge.map(()=>[0,1])])).toEqual([])
 for (const bad of [null,[],[[1,0],...knowledge.map(()=>[0,0])],[[1,0],...knowledge.map(()=>[Infinity,1])]]) expect(()=>vectorSearch(bad)).toThrow()
 expect(await hybridRetrieve('力竭',async()=>{throw Error('unavailable')})).toMatchObject({method:'keyword_fallback',passages:[{id:'R1'}]})
 expect(await hybridRetrieve('不相关',async()=>[])).toEqual({method:'keyword_fallback',passages:[]})
})
test('嵌入超时回退',async()=>{
 vi.useFakeTimers()
 try {
   const task=hybridRetrieve('力竭',()=>new Promise(()=>{}))
   await vi.advanceTimersByTimeAsync(6001)
   expect(await task).toMatchObject({method:'keyword_fallback',passages:[{id:'R1'}]})
 }finally{vi.useRealTimers()}
})
