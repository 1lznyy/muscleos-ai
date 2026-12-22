import { test, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ReviewSkill from '../src/ReviewSkill.vue'
import { reviewTraining, reviewExercise } from '../shared/reviewSkill'
import { dayAt } from '../shared/training'
const today='2026-12-22'
const row=(offset=0,demo=0,exercise='杠铃卧推',kg=80)=>({exercise,kg,sets:3,reps:6,day:dayAt(offset,Date.parse(today)),demo,id:1})
test('compare consecutive windows including their edges',()=>{
 for (const d of [7,14,30] as const){
 const rows=[row(1),row(),row(1-d),row(-d),row(1-2*d),row(-2*d)]
 expect(reviewTraining(rows,today,d)).toMatchObject({totalKg:2880,previousKg:2880,comparison:0,active:2,sets:6})
 }
})
test('no sample mixing, missing prior period never implies growth',()=>{
 expect(reviewTraining([row(),row(-7,1)],today,7)).toMatchObject({example:false,hiddenDemo:true,comparison:null,previousKg:null})
 expect(reviewTraining([row(0,1),row(-7)],today,7)).toMatchObject({active:0,comparison:null})
 expect(reviewTraining([],today,7).distribution).toEqual([])
 expect(reviewExercise([],today,'杠铃卧推',false).progression).toBe('')
})
test('review switches period and exercise without network or writes',async()=>{
 const request=vi.fn()
 vi.stubGlobal('fetch',request)
 const w=mount(ReviewSkill,{props:{today,rows:[row(0,1),row(-9,1,'杠铃划船',60),row(-5,1)]}})
 try{
 await w.get('.review-open').trigger('click')
 expect(w.text()).toContain('示例数据')
 expect(w.text()).toContain('增加')
 expect(w.findAll('code')).toHaveLength(4)
 await w.get('select').setValue('杠铃划船')
 expect(w.get('.review-detail').text()).toContain('杠铃划船')
 await w.findAll('.review-period button')[1].trigger('click')
 expect(w.text()).toContain('背部 3 组')
 await w.setProps({rows:[]})
 expect(w.find('select').exists()).toBe(false)
 expect(w.text()).toContain('没有记录')
 expect(request).not.toHaveBeenCalled()
 }finally{w.unmount();vi.unstubAllGlobals()}
})
