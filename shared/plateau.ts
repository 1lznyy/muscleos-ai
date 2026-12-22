import { dayAt, type Training } from './training.ts'

// Compare like-for-like loads, never a single vs a higher-rep set.
export function analyzePlateau(rows: Training[], exercise: string, today: string) {
  const start = dayAt(-29, Date.parse(today))
  const recent = rows.filter(r => r.exercise === exercise && r.day >= start && r.day <= today)
  const example = recent.length > 0 && recent.every(r => !!r.demo)
  const selected = recent.filter(r => !!r.demo === example)
  const days = [...new Set(selected.map(r => r.day))].sort().slice(-3)
  const loads = days.map(day => {
    const max = new Map<number, number>()
    for (const r of selected) {
      if (r.day === day) max.set(r.reps, Math.max(max.get(r.reps) ?? 0, r.kg))
    }
    return max
  })
  const base = { exercise, start, today, example, days }
  const prefix = (example ? '【示例】' : '【个人】') + exercise + '近30天'
  if (days.length < 3) return { ...base, status: 'insufficient', text: prefix + '有' + days.length + '个训练日，至少需要3个独立训练日才能比较。' }
  const latest = loads[2]
  const reps = [...latest.keys()].filter(n => loads.every(m => m.has(n)))
    .sort((a,b) => latest.get(b)! - latest.get(a)! || b-a)[0]
  if (reps === undefined) return { ...base, status: 'incomparable', text: prefix + '最近3个训练日没有相同次数的组，暂时无法直接比较重量。' }
  const kg = loads.map(m => m.get(reps)!)
  const deltaKg = kg[2] - kg[0]
  const status = deltaKg > 0 ? 'up' : deltaKg < 0 ? 'down' : 'unchanged'
  const change = deltaKg === 0 ? '首尾持平' : '末次比首次' + (deltaKg > 0 ? '增加' : '减少') + Math.abs(deltaKg) + ' kg'
  const series = days.map((d,i) => d.slice(5) + ' ' + kg[i] + ' kg').join(' → ')
  return { ...base, status, reps, kg, deltaKg, text: prefix + '最近3个训练日，每组' + reps + '次的最高重量依次为\n' + series + '。\n' + change + '。仅凭这3天不能断定长期停滞，动作幅度和剩余力竭次数也会影响表现。' }
}
