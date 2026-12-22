import { expect, test, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ExerciseLibrary from '../src/ExerciseLibrary.vue'
import App from '../src/App.vue'
import { catalog, byName, categories, equipmentTypes, usageByName } from '../shared/catalog'
import { exercises, groupOf, initial } from '../shared/training'
const today='2026-12-21'
const row={exercise:'杠铃卧推',kg:80,reps:6,sets:3,id:1,day:today,demo:0}
HTMLDialogElement.prototype.showModal=function(){this.open=true}
HTMLDialogElement.prototype.close=function(){this.open=false}
afterEach(()=>{vi.unstubAllGlobals();localStorage.clear();document.body.innerHTML=''})
test('目录无丢失或重复；展示分类不改变原统计与重量',()=>{
 expect(catalog).toHaveLength(exercises.length)
 expect(new Set(catalog.map(x=>x.name)).size).toBe(exercises.length)
 for(const item of catalog){
   expect(categories).toContain(item.category)
   expect(equipmentTypes).toContain(item.equipment)
   expect(item.group).toBe(groupOf({...row,exercise:item.name}))
   expect(item.muscles.length).toBeGreaterThan(0)
 }
 for(const [name,category,equipment,focus] of [
   ['上斜杠铃卧推','胸部','杠铃','上胸'],
   ['绳索直臂下压','背部','绳索','背阔肌 / 垂直拉'],
   ['蝴蝶机反向飞鸟','肩部','固定器械','后束'],
   ['坐姿腿弯举','腿部','固定器械','腘绳肌'],
   ['杠铃臀推','臀部','杠铃','臀大肌'],
   ['直杆绳索下压','肱三头肌','绳索','三头肌综合'],
   ['锤式弯举','肱二头肌','哑铃','肱肌 / 肱桡肌'],
   ['杠铃耸肩','斜方肌','杠铃','上斜方肌'],
   ['站姿提踵','小腿','其他 / 未指定','小腿后侧'],
 ]){
   expect(byName.get(name)).toMatchObject({category,equipment,focus})
 }
})
test('筛选相交、搜索别名、重置、空状态，以及正背面示意',async()=>{
 const w=mount(ExerciseLibrary,{props:{rows:[],favorites:[]}})
 expect(w.findAll('.exercise-card')).toHaveLength(catalog.length)
 await w.get('.library-categories button:nth-of-type(2)').trigger('click')
 expect(w.findAll('.exercise-card').length).toBe(catalog.filter(x=>x.category==='胸部').length)
 await w.findAll('.library-focus button').find(b=>b.text()==='上胸')!.trigger('click')
 await w.findAll('.library-filter button').find(b=>b.text()==='杠铃')!.trigger('click')
 expect(w.findAll('.exercise-card').map(c=>c.get('strong').text())).toEqual(['上斜杠铃卧推'])
 await w.get('.library-reset').trigger('click')
 await w.get('input').setValue('bench press')
 expect(w.findAll('.exercise-card')).toHaveLength(1)
 await w.get('[aria-label="选择 杠铃卧推"]').trigger('click')
 expect(w.emitted('choose')).toEqual([['杠铃卧推']])
 await w.get('[aria-label="收藏 杠铃卧推"]').trigger('click')
 expect(w.emitted('favorite')).toEqual([['杠铃卧推']])
 await w.get('[aria-label="清空动作搜索"]').trigger('click')
 await w.get('input').setValue('不存在的动作')
 expect(w.get('.library-empty').text()).toContain('没有找到')
 await w.get('.library-empty button').trigger('click')
 expect(w.findAll('.exercise-card')).toHaveLength(catalog.length)
 await w.findAll('.library-segment button')[1].trigger('click')
 expect(w.findAll('.exercise-card').length).toBeGreaterThan(20)
 expect(w.findAll('.exercise-card').length).toBeLessThan(catalog.length)
 w.unmount()
})
test('常练按个人不同日期排序，不计示例；收藏和选择标识正常',async()=>{
 const rows=[row,{...row,id:2},{...row,id:3,day:'2026-12-20'}, {...row,id:4,exercise:'杠铃划船'}, {...row,id:5,exercise:'杠铃深蹲',demo:1}]
 expect([...usageByName(rows)]).toEqual([['杠铃卧推',2],['杠铃划船',1]])
 const w=mount(ExerciseLibrary,{props:{rows,favorites:['杠铃划船'],current:'杠铃卧推',picker:true}})
 expect(w.get('.is-current strong').text()).toBe('杠铃卧推')
 await w.get('.library-categories button').trigger('click')
 await w.findAll('.library-segment button')[2].trigger('click')
 expect(w.findAll('.exercise-card strong').map(x=>x.text())).toEqual(['杠铃卧推','杠铃划船'])
 expect(w.text()).toContain('练过 2 天')
 await w.findAll('.library-segment button')[3].trigger('click')
 expect(w.findAll('.exercise-card strong').map(x=>x.text())).toEqual(['杠铃划船'])
 await w.get('[aria-label="取消收藏 杠铃划船"]').trigger('click')
 expect(w.emitted('favorite')).toEqual([['杠铃划船']])
 await w.setProps({favorites:[]})
 expect(w.get('.library-empty').text()).toContain('没有匹配的收藏')
 await w.findAll('.library-segment button')[2].trigger('click')
 await w.setProps({rows:[]})
 expect(w.get('.library-empty').text()).toContain('没有匹配的个人记录')
 await w.findAll('.library-segment button')[0].trigger('click')
 expect(w.findAll('.exercise-card')).toHaveLength(catalog.length)
 await w.findAll('.library-segment button')[1].trigger('click')
 expect(w.findAll('.exercise-card').length).toBeGreaterThan(20)
 expect(w.findAll('.exercise-card').length).toBeLessThan(catalog.length)
 w.unmount()
})
test('独立动作库选择后进入原记录表单；picker取消与更换不破坏其他字段',async()=>{
 vi.stubGlobal('scrollTo',vi.fn())
 const api=vi.fn().mockResolvedValueOnce(Response.json({rows:[row],today,profile:initial,owner:'test-owner'}))
 .mockResolvedValueOnce(Response.json({...row,id:20,exercise:'杠铃深蹲',kg:95,reps:8,sets:3}))
 vi.stubGlobal('fetch',api)
 localStorage.setItem('muscleos:favorite-exercises:test-owner',JSON.stringify(['杠铃卧推','不存在',1]))
 const w=mount(App,{props:{owner:'test-owner'},attachTo:document.body})
 await flushPromises()
 await w.findAll('nav button')[8].trigger('click')
 expect(w.get('h1').text()).toBe('动作库')
 expect(w.get('[aria-label="取消收藏 杠铃卧推"]').attributes('aria-pressed')).toBe('true')
 await w.get('[aria-label="收藏 杠铃深蹲"]').trigger('click')
 expect(JSON.parse(localStorage.getItem('muscleos:favorite-exercises:test-owner')!)).toEqual(['杠铃卧推','杠铃深蹲'])
 await w.get('[aria-label="选择 杠铃卧推"]').trigger('click')
 expect(w.get('#selected-exercise').text()).toBe('杠铃卧推')
 await w.get('dialog input[name=reps]').setValue(8)
 await w.get('.exercise-trigger').trigger('click')
 expect((w.get('dialog.catalog-dialog').element as HTMLDialogElement).open).toBe(true)
 await w.get('[aria-label="关闭动作库"]').trigger('click')
 expect((w.get('dialog.catalog-dialog').element as HTMLDialogElement).open).toBe(false)
 expect((w.get('dialog input[name=reps]').element as HTMLInputElement).value).toBe('8')
 await w.get('.exercise-trigger').trigger('click')
 await w.get('dialog.catalog-dialog').get('input').setValue('杠铃深蹲')
 await w.get('dialog.catalog-dialog').get('[aria-label="选择 杠铃深蹲"]').trigger('click')
 expect((w.get('dialog input[name=load]').element as HTMLInputElement).value).toBe('95')
 expect((w.get('dialog input[name=reps]').element as HTMLInputElement).value).toBe('8')
 await w.get('dialog form').trigger('submit')
 await flushPromises()
 expect(JSON.parse((api.mock.calls as unknown as [string, RequestInit][])[1][1].body as string)).toMatchObject({exercise:'杠铃深蹲',kg:95,reps:8,sets:3})
 w.unmount()
})
