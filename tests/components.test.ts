import { expect, test, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import App from '../src/App.vue'
import { tint, type MapState } from '../src/MuscleMap'
import { summarize } from '../shared/training'
// jsdom lacks native dialog methods. Browser tests use the real dialog.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
}
const today = '2026-12-21'
const row = { exercise: '杠铃卧推', kg: 80, sets: 3, reps: 6, id: 1, day: today, demo: 0 }
const data = { today, rows: [row, { ...row, id: 2, exercise: '杠铃划船', demo: 1 }] }
const open = () => mount(App, { attachTo: document.body })
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})
test('不同组数映射到不同颜色', () => {
  expect(new Set([0, 2, 5, 7, 10].map(tint)).size).toBe(5)
})
test('React 组件支持先赋值、键盘选择和重新挂载', async () => {
  const el = document.createElement('muscle-map') as HTMLElement & { model: MapState }
  el.model = { counts: summarize([], 7).byGroup, selected: null }
  const handler = vi.fn()
  el.addEventListener('muscle-select', handler)
  const target = () => el.shadowRoot?.querySelector('[data-group="胸部"]')
  for (let i = 0; i < 2; i++) {
    document.body.append(el)
    await vi.waitFor(() => expect(target()).toBeTruthy())
    target()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    el.remove()
    expect(target()).toBeFalsy()
  }
  expect(handler).toHaveBeenCalledTimes(2)
})
test('Vue 接收 React 筛选事件并将新记录同步回肌群图', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json(data))
    .mockResolvedValueOnce(Response.json({ ...row, id: 3 }))
  vi.stubGlobal('fetch', api)
  const w = open()
  await flushPromises()
  const el = w.get('muscle-map').element
  const chest = () => el.shadowRoot?.querySelector('[data-group="胸部"]')
  await vi.waitFor(() => expect(chest()).toBeTruthy())
  chest()!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await flushPromises()
  expect(w.findAll('tbody tr')).toHaveLength(1)
  await w.get('.top .primary').trigger('click')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.get('.metrics').text()).toContain('4,320')
  await vi.waitFor(() => expect(chest()?.getAttribute('fill')).toBe(tint(6)))
  await w.get('.records button').trigger('click')
  expect(w.findAll('tbody tr')).toHaveLength(3)
  await w.findAll('.switch button')[1].trigger('click')
  expect(w.findAll('.bars>div')).toHaveLength(14)
  w.unmount()
})
test('可重试加载，保存失败时保留输入且不增加记录', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(Response.json(data))
      .mockRejectedValueOnce(Error()),
  )
  const w = open()
  await flushPromises()
  await w.get('main .panel button').trigger('click')
  await flushPromises()
  await w.get('.groups button').trigger('click')
  await w.get('.groups button').trigger('click')
  await w.get('.top .primary').trigger('click')
  await w.get('.exercise-trigger').trigger('click')
  await w.get('[aria-label="搜索动作库"]').setValue('杠铃深蹲')
  await w.get('[aria-label="选择 杠铃深蹲"]').trigger('click')
  expect(w.get('input').element.value).toBe('95')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.get('[role=alert]').text()).toContain('保存未确认')
  expect(w.findAll('tbody tr')).toHaveLength(2)
  await w.get('[aria-label="关闭"]').trigger('click')
  w.unmount()
})

import { initial } from '../shared/training'
test('六页导航、筛选、编辑、复制、删除及档案开关', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal(
    'confirm',
    vi.fn(() => true),
  )
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ...data, profile: initial }))
    .mockResolvedValueOnce(Response.json({ ...row, kg: 88 }))
    .mockResolvedValueOnce(Response.json({ ...row, id: 4 }))
    .mockResolvedValueOnce(Response.json({ deleted: true }))
    .mockResolvedValueOnce(Response.json({ ...initial, includeDemo: false }))
  vi.stubGlobal('fetch', api)
  const w = open()
  await flushPromises()
  const go = (n: number) => w.findAll('nav button')[n].trigger('click')
  await go(2)
  await w.get('.groups button').trigger('click')
  await w.get('.more').trigger('click')
  expect(w.findAll('tbody tr')).toHaveLength(1)
  await w.get('.filters button').trigger('click')
  await w.get('.filters input').setValue('卧推')
  await w.get('[title="编辑"]').trigger('click')
  await w.get('dialog input').setValue(88)
  await w.get('dialog form').trigger('submit')
  await flushPromises()
  expect(api.mock.calls[1][1].method).toBe('PUT')
  expect(w.get('tbody').text()).toContain('88 kg')
  await w.get('[title="复制到今天"]').trigger('click')
  await w.get('dialog form').trigger('submit')
  await flushPromises()
  expect(w.findAll('tbody tr')).toHaveLength(3)
  await w.get('[title="删除"]').trigger('click')
  await flushPromises()
  expect(w.findAll('tbody tr')).toHaveLength(2)
  await go(4)
  expect(w.get('.coach').text()).toContain('本地规则')
  await w.get('.coach button').trigger('click')
  expect(w.get('.wide').text()).toContain('88 kg')
  await w.get('.person').trigger('click')
  await w.get('.toggle input').setValue(false)
  await w.get('.bio form').trigger('submit')
  await flushPromises()
  expect(w.get('.bio').text()).toContain('档案已保存')
  await go(0)
  expect(w.findAll('tbody tr')).toHaveLength(1)
  await w.findAll('.switch button')[2].trigger('click')
  expect(w.findAll('.bars>div')).toHaveLength(30)
  w.unmount()
})

import SessionGate from '../src/SessionGate.vue'
test('登录界面可创建账号、退出再登录、切换迁移与修改密码', async () => {
  const user = { owner: 'owner1', guest: false }
  const fetcher=vi.fn()
    .mockResolvedValueOnce(new Response(null,{status:401}))
    .mockResolvedValueOnce(Response.json(user))
    .mockResolvedValueOnce(Response.json({...data,...user}))
    .mockResolvedValueOnce(Response.json({ok:true}))
    .mockResolvedValueOnce(Response.json({error:'无效'},{status:401}))
    .mockResolvedValueOnce(Response.json(user))
    .mockResolvedValueOnce(Response.json({...data,...user}))
  vi.stubGlobal('fetch',fetcher)
  const w=mount(SessionGate,{attachTo:document.body})
  await flushPromises()
  await w.get('muscle-map').trigger('muscle-select',{detail:'胸部'})
  await w.get('.bind-mode').trigger('click');expect(w.get('[name=loginCode]')).toBeTruthy()
  await w.get('.toggleMode').trigger('click')
  await w.get('.change-mode').trigger('click');expect(w.get('[name=newPassword]')).toBeTruthy()
  await w.get('.toggleMode').trigger('click');await w.get('.toggleMode').trigger('click')
  await w.get('[name=username]').setValue('test_user')
  await w.get('[name=nickname]').setValue('测试')
  await w.get('[name=password]').setValue('a long password!')
  await w.get('.reveal-password').trigger('click');expect(w.get('[name=password]').attributes('type')).toBe('text')
  await w.get('.reveal-password').trigger('click')
  await w.get('form').trigger('submit');await flushPromises()
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toMatchObject({mode:'password-register',username:'test_user',name:'测试'})
  await w.get('.logout').trigger('click');await flushPromises()
  await w.get('[name=username]').setValue('test_user');await w.get('[name=password]').setValue('invalid password')
  await w.get('form').trigger('submit');await flushPromises();expect(w.text()).toContain('无效')
  await w.get('[name=password]').setValue('a long password!')
  await w.get('form').trigger('submit');await flushPromises();expect(w.get('h1').text()).toContain('训练总览')
  w.unmount()
})
test('访客可直接体验，恢复既有会话不需重复登录', async () => {
  const user = { owner: 'visitor', guest: true }
  const api = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(Response.json(user))
    .mockResolvedValueOnce(Response.json({ ...data, ...user }))
    .mockResolvedValueOnce(Response.json(user))
    .mockResolvedValueOnce(Response.json({ ...data, ...user }))
  vi.stubGlobal('fetch', api)
  const w = mount(SessionGate, { attachTo: document.body })
  await flushPromises()
  await w.get('.guest').trigger('click')
  await flushPromises()
  expect(w.get('.logout').text()).toContain('退出体验')
  w.unmount()
  const restored = mount(SessionGate, { attachTo: document.body })
  await flushPromises()
  expect(restored.get('h1').text()).toContain('训练总览')
  restored.unmount()
})

import CycleBoard from '../src/CycleBoard.vue'
import StrengthLab from '../src/StrengthLab.vue'
import { template } from '../shared/performance'
test('周期编辑、取消、失败保留、保存和训练预填', async () => {
  const cycle = template(today)
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(Response.json(cycle))
  const w = mount(CycleBoard, { props: { today, cycle, rows: [row], request } })
  await w.get('.taskline button').trigger('click')
  expect(w.emitted('record')?.[0][0]).toMatchObject({ sets: 1, exercise: '杠铃卧推' })
  await w.get('.buttons .ghost').trigger('click')
  await w.findAll('.dayGrid button')[3].trigger('click')
  await w.get('.addTask').trigger('click')
  await w.get('.editTask select').setValue('杠铃深蹲')
  expect((w.get('.editTask input').element as HTMLInputElement).value).toBe('95')
  await w.get('.editTask button').trigger('click')
  await w.get('.buttons .ghost').trigger('click')
  await w.get('.buttons .ghost').trigger('click')
  await w.get('.options select').setValue('减脂')
  await w.get('.options input').setValue(today)
  const inputs = w.findAll('.editTask input')
  await inputs[0].setValue(0)
  await w.get('.primary').trigger('click')
  expect(w.text()).toContain('至少保留一个训练日')
  await inputs[0].setValue(85)
  await inputs[1].setValue(8)
  await inputs[2].setValue(3)
  await w.get('.primary').trigger('click')
  await flushPromises()
  expect(w.text()).toContain('失败')
  await w.get('.primary').trigger('click')
  await flushPromises()
  expect(w.emitted('save')).toHaveLength(1)
  w.unmount()
})
test('切换个人和示例，体重保存与删除', async () => {
  vi.stubGlobal(
    'confirm',
    vi.fn(() => true),
  )
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 400 }))
    .mockResolvedValueOnce(Response.json({ day: today, kg: 84 }))
    .mockResolvedValueOnce(Response.json({ deleted: true }))
  const w = mount(StrengthLab, {
    props: {
      today,
      rows: [...data.rows, { ...row, day: '2026-12-20', kg: 75 }],
      weights: [{ day: '2026-12-14', kg: 83 }],
      request,
    },
  })
  expect(w.findAll('.trace circle')).toHaveLength(2)
  await w.findAll('.switch button')[1].trigger('click')
  await w.get('select').setValue('杠铃划船')
  expect(w.text()).toContain('示例数据')
  await w.findAll('.switch button')[0].trigger('click')
  await w.get('input[type="date"]').setValue(today)
  await w.get('input[type="number"]').setValue(84)
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.text()).toContain('操作未完成')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.emitted('update')?.[0][0]).toHaveLength(2)
  await w.get('.point button').trigger('click')
  await flushPromises()
  expect(w.emitted('update')?.[1][0]).toHaveLength(0)
  w.unmount()
})
test('未启用的模板可保存，跨页面同步个人训练', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(data))
      .mockResolvedValueOnce(Response.json(template(today)))
      .mockResolvedValueOnce(Response.json({ ...row, id: 4, sets: 1 })),
  )
  const w = open()
  await flushPromises()
  await w.findAll('nav button')[6].trigger('click')
  await w.get('.cycle .primary').trigger('click')
  await flushPromises()
  await w.get('.taskline button').trigger('click')
  await w.get('dialog form').trigger('submit')
  await flushPromises()
  expect(w.get('.detail').text()).toContain('4 / 4')
  await w.findAll('nav button')[7].trigger('click')
  expect(w.get('.strength').text()).toContain('96')
  w.unmount()
})
test('新重量纪录提示与总览周期入口', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ ...data, cycle: template(today) }))
      .mockResolvedValueOnce(Response.json({ ...row, kg: 82.5, id: 5 })),
  )
  const w = open()
  await flushPromises()
  await w.get('.top .primary').trigger('click')
  await w.get('dialog form input').setValue(82.5)
  await w.get('dialog form').trigger('submit')
  await flushPromises()
  expect(w.get('[role="status"]').text()).toContain('82.5 kg')
  await w.get('[role="status"]').trigger('click')
  await w.get('.summaryPlan').trigger('click')
  expect(w.get('.cycle').text()).toContain('两周')
  w.unmount()
})

import CoachChat from '../src/CoachChat.vue'
import { advice } from '../shared/coach'
test('私教请求、离线回退与计划确认', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ answer: '模型测试', model: 'mock' }))
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce(Response.json(template(today)))
  vi.stubGlobal(
    'confirm',
    vi.fn(() => true),
  )
  const w = mount(CoachChat, { props: { rows: data.rows, cycle: null, goal: 5, today, request } })
  await w.get('.prompts button').trigger('click')
  await flushPromises()
  expect(w.text()).toContain('模型测试')
  await w.get('input').setValue('总结卧推')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.text()).toContain('连接失败')
  await w.findAll('.prompts button')[1].trigger('click')
  expect(w.text()).toContain('单次未达标')
  await w.findAll('.prompts button')[2].trigger('click')
  expect(w.get('.draft').text()).toContain('坐姿推肩')
  expect(request).toHaveBeenCalledTimes(2)
  await w.get('.draft button').trigger('click')
  await flushPromises()
  expect(w.emitted('apply')).toHaveLength(1)
  w.unmount()
})
test('私教分配周期，按动作跟进', () => {
  for (const n of [1, 2, 3, 4, 5, 6, 7]) {
    const plan = advice('胸部每周' + n + '练', [], today, 5, null).plan!
    expect(plan.days.filter((d) => d.length)).toHaveLength(n * 2)
  }
  expect(advice('深蹲停滞', [], today, 5, null).text).toContain('暂无')
  expect(advice('划船加重', [], today, 5, null).name).toBe('杠铃划船')
  expect(advice('腿部计划', [], today, 5, template(today)).plan?.days[0][0].exercise).toBe(
    '杠铃深蹲',
  )
  expect(advice('背部计划', [], today, 5, null).plan?.days[0][0].exercise).toBe('杠铃划船')
  expect(advice('还可以吗', [], today, 5, null, '坐姿推肩').name).toBe('坐姿推肩')
})

import VolumeChart from '../src/VolumeChart.vue'
test('容量柱支持悬停、触摸和键盘聚焦',async()=>{
 const w=mount(VolumeChart,{props:{stats:summarize(data.rows,7,today),period:7,today}})
 const bar=w.findAll('.bars>div')[6]
 for(const event of ['mouseenter','mouseleave','focus','blur','click']){
 await bar.trigger(event)
 expect(w.get('h2').text()).toContain(['blur','mouseleave'].includes(event)?'单位':'2,880')
 }
 w.unmount()
})

test('空状态能清除筛选或打开训练表单', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ...data, rows: [] })))
  const w = open()
  await flushPromises()
  expect(w.get('.empty-records').text()).toContain('没有匹配的记录')
  await w.get('.empty-records button').trigger('click')
  expect(w.get('dialog').element.open).toBe(true)
  await w.get('[aria-label="关闭"]').trigger('click')
  await w.findAll('nav button')[1].trigger('click')
  await w.get('.filters input').setValue('卧推')
  await w.get('.empty-records button').trigger('click')
  expect((w.get('.filters input').element as HTMLInputElement).value).toBe('')
  w.unmount()
})
test('私教请求失败时保留规则回答并明确标注来源', async () => {
  const request = vi.fn().mockResolvedValue(Response.json({ error: '请求失败' }, { status: 503 }))
  const w = mount(CoachChat, { props: { rows: data.rows, cycle: null, goal: 5, today, request } })
  await w.get('.prompts button').trigger('click')
  await flushPromises()
  expect(w.get('.turn small').text()).toContain('本地规则 · 请求失败')
  expect(w.get('.answer').text().length).toBeGreaterThan(0)
  w.unmount()
})

test('同周期对照支持键盘核对日期，切换到空周期会隐藏对比', async () => {
  const previous = summarize([{ ...row, day: '2026-12-14', kg: 60 }], 7, '2026-12-14')
  const w = mount(VolumeChart, { props: { stats: summarize([row], 7, today), period: 7, today, previous } })
  await w.get('.compare').trigger('click')
  expect(w.findAll('.bars path')).toHaveLength(3)
  await w.findAll('.bars>div')[6].trigger('keydown', {key:'Enter'})
  expect(w.get('.old-day').text()).toContain('12/14 · 1,080 kg')
  await w.findAll('.bars>div')[5].trigger('keydown', {key:' '})
  expect(w.get('.old-day').text()).toContain('12/13')
  await w.setProps({ previous: summarize([], 7, '2026-12-14') })
  expect(w.find('.compare').exists()).toBe(false)
  expect(w.findAll('.bars path')).toHaveLength(2)
  w.unmount()
})

test('移动端底栏、更多菜单与头像可直接切换页面', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(data)))
  const w = open()
  await flushPromises()
  await w.findAll('.dock button')[1].trigger('click')
  expect(w.get('h1').text()).toBe('训练日志')
  await w.findAll('.dock button')[4].trigger('click')
  expect(w.get('dialog.sheet').element.hasAttribute('open')).toBe(true)
  await w.get('.sheet>button').trigger('click')
  expect(w.get('h1').text()).toBe('数据分析')
  await w.get('.mobile-profile').trigger('click')
  expect(w.get('h1').text()).toBe('个人档案')
  w.unmount()
})

test('肌群聚焦提示显示真实组数，Escape 收起且不发送筛选事件', async () => {
  const el = document.createElement('muscle-map') as HTMLElement & {model:MapState}
  el.model={counts:summarize([row],7,today).byGroup,selected:'胸部'}
  const pick=vi.fn()
  el.addEventListener('muscle-select',pick)
  document.body.append(el)
  const chest=()=>el.shadowRoot?.querySelector('[data-group="胸部"]')
  await vi.waitFor(()=>expect(chest()).toBeTruthy())
  chest()!.dispatchEvent(new FocusEvent('focusin',{bubbles:true}))
  await vi.waitFor(()=>expect(el.shadowRoot?.querySelector('output')?.textContent).toContain('胸部 · 3 组'))
  chest()!.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))
  await vi.waitFor(()=>expect(el.shadowRoot?.querySelector('output')).toBeNull())
  expect(pick).not.toHaveBeenCalled()
  el.remove()
})
test('平滑曲线悬浮显示数据且没有常驻标签', async () => {
  const w=mount(VolumeChart,{props:{stats:summarize([row],7,today),period:7,today}})
  expect(w.get('.bars path').attributes('d')).toContain('C')
  expect(w.findAll('.bars b')).toHaveLength(0)
  const target=w.findAll('.bars>div')[6]
  await target.trigger('mouseenter')
  expect(w.get('.glass-tip').text()).toContain('1,440 kg')
  await target.trigger('mouseleave')
  expect(w.find('.glass-tip').exists()).toBe(false)
  w.unmount()
})

import { resting, validProfile as checkProfile } from '../shared/training'
test('静息代谢范围、参数校验和未设置状态',()=>{
 expect(resting(186,84,20,'M')).toBe(1908)
 expect(resting(186,84,20,'F')).toBe(1742)
 expect(resting(186,84,18,'M')).toBeNull()
 expect(resting(186,84,79,'F')).toBeNull()
 expect(resting(186,84,20)).toBeNull()
 expect(checkProfile({...initial,age:-1})).toBe(false)
 expect(checkProfile({...initial,sex:'x'})).toBe(false)
})
