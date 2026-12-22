import { test, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { parseXunji } from '../shared/xunji'
import ImportPanel from '../src/ImportPanel.vue'
const head='日期,动作,组号,重量kg,次数,容量kg,已完成'
const line=(index:number,kg=40,reps=10,total=400,done='是')=>`2026-12-02,悍马机卧推,${index},${kg},${reps},${total},${done}`
const csv=[head,line(1),line(2),line(3,40,0,0),line(4,40,10,400,'否')].join('\r\n')
test('解析完成组并保留重复训练组，拒绝异常 CSV',()=>{
  expect(parseXunji('\uFEFF'+csv,'2026-12-22')[0].entries).toHaveLength(2)
  for(const bad of [
    'foo', head+'\n'+line(1,40,10,401), head+'\n'+line(1)+'\n'+line(1),
    head+'\n'+line(1).replace('2026-12-02','2026-12-32'),
    head+'\n'+line(1).replace('悍马机卧推','不存在'),
    head+'\n'+line(1,40,10,400,'未知'),
    head+'\n'+line(1,40,0,0),
    [head,...Array.from({length:101},(_,i)=>line(i+1))].join('\n')
  ]) expect(()=>parseXunji(bad,'2026-12-22')).toThrow()
})
test('导入界面预览、确认和失败反馈',async()=>{
  const request=vi.fn().mockResolvedValueOnce(Response.json({inserted:2,skipped:false})).mockResolvedValueOnce(Response.json({inserted:0,skipped:true})).mockResolvedValueOnce(new Response(null,{status:500}))
  const w=mount(ImportPanel,{props:{today:'2026-12-22',request}})
  await w.get('button').trigger('click')
  const input=w.get('input')
  const load=async (data:string)=>{
    Object.defineProperty(input.element,'files',{configurable:true,value:[{text:async()=>data,size:data.length}]})
    await input.trigger('change'); await flushPromises()
  }
  await load('bad');expect(w.text()).toContain('表头')
  for (const msg of ['导入 2 组','跳过 1 个','导入中断']) {
    await load(csv)
    expect(w.text()).toContain('800 kg')
    await w.findAll('button')[1].trigger('click'); await flushPromises()
    expect(w.text()).toContain(msg)
  }
  expect(w.emitted('imported')).toHaveLength(3)
  await w.setProps({guest:true})
  expect(w.text()).toContain('正式账号')
  w.unmount()
})
