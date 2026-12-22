import { analyzePlateau } from './plateau.ts'
import { exercises, groups, summarize, volume, dayAt, type Training } from './training.ts'
import { performance, progression } from './performance.ts'

export function executeCoachTool(name: string, args: unknown, rows: Training[], today: string) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw Error('invalid arguments')
  const input = args as Record<string, unknown>
  const scoped = rows.filter(r => r.day <= today && r.day >= dayAt(-59, Date.parse(today)))
  if (name === 'get_training_volume' || name === 'get_muscle_volume') {
    if (Object.keys(input).length !== 1 || ![7,14,30].includes(input.days as number)) throw Error('invalid period')
    const days = input.days as number
    const current = scoped.filter(r => r.day >= dayAt(1-days, Date.parse(today)))
    const s = summarize(current, days, today)
    const example = current.some(r => r.demo)
    if (name === 'get_training_volume') {
      const earlier = summarize(scoped, days, dayAt(-days, Date.parse(today)))
      return { label: '训练容量', detail: `近${days}天 · ${s.total.toLocaleString('en-US')} kg / ${s.sets}组`, data: { days, today, example, totalKg: s.total, sets: s.sets, trainingDays: s.active, previousKg: earlier.total, deltaKg: s.total - earlier.total, previousIncludesExamples: scoped.some(r => r.demo && r.day < dayAt(1-days, Date.parse(today)) && r.day >= dayAt(1-2*days, Date.parse(today))) } }
    }
    const distribution = groups.map(g => ({ group: g, sets: s.byGroup[g], kg: current.filter(r => exercises.some(([n, group]) => n === r.exercise && group === g)).reduce((n,r) => n + volume(r),0) }))
    return { label: '肌群分布', detail: `近${days}天 · ${s.sets}组`, data: { days, today, example, distribution } }
  }
  if (!['get_strength_trend','get_training_history','analyze_plateau'].includes(name)) throw Error('unknown tool')
  if (Object.keys(input).length !== 1 || typeof input.exercise !== 'string' || !exercises.some(([name]) => name === input.exercise)) throw Error('invalid exercise')
  const exercise = input.exercise
  if (name === 'analyze_plateau') {
    const data = analyzePlateau(scoped, exercise, today)
    return { label: '瓶颈分析', detail: data.text, data }
  }
  const recent = scoped.filter(r => r.day >= dayAt(-29, Date.parse(today)) && r.exercise === exercise)
  // Never mix demo and personal values when analysing individual strength.
  const personal = recent.filter(r => !r.demo)
  const dataRows = personal.length ? personal : recent
  const example = dataRows.some(r=>r.demo)
  if (name === 'get_training_history') {
    const entries = [...dataRows].sort((a,b)=>b.day.localeCompare(a.day)||b.id-a.id).slice(0,10).map(({day,kg,reps,sets})=>({day,kg,reps,sets}))
    return { label: '训练历史', detail: `${exercise} · ${entries.length}条`, data: { exercise, today, example, entries } }
  }
  const p = performance(dataRows, exercise)
  return { label: '力量趋势', detail: `${exercise} · ${p.history.length}个训练日`, data: { exercise, today, example, trainingDays: p.history.length, maxKg: p.max || null, measuredSingleKg: p.single || null, estimated1RMKg: p.best || null, recentDays: p.history.slice(-3), progression: progression(dataRows, exercise) } }
}
