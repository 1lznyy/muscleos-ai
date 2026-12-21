import { dayAt, exercises, isEntry, volume, type Training, type Entry } from './training.ts'
export const phases = ['增肌', '维持', '减脂'] as const
export type Cycle = { start: string; phase: (typeof phases)[number]; days: Entry[][] }
export type WeighIn = { day: string; kg: number }
export function validDay(value: unknown, today = dayAt()): value is string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d\d-\d\d$/.test(value) ||
    value < '2000-01-01' ||
    value > today
  )
    return false
  const ts = Date.parse(value)
  return Number.isFinite(ts) && dayAt(0, ts) === value
}
export function validCycle(value: unknown, today = dayAt()): value is Cycle {
  const c = value as Cycle
  return (
    !!c &&
    phases.includes(c.phase) &&
    validDay(c.start, today) &&
    Array.isArray(c.days) &&
    c.days.length === 14 &&
    c.days.some((d) => Array.isArray(d) && d.length > 0) &&
    c.days.every(
      (d) =>
        Array.isArray(d) &&
        d.length <= 5 &&
        d.every(isEntry) &&
        new Set(d.map((e) => e.exercise)).size === d.length,
    )
  )
}
export function target(index: number): Entry {
  const [exercise, , kg] = exercises[index]
  const accessory = [5, 8, 9, 10].includes(index)
  return { exercise, kg, sets: accessory ? 3 : 4, reps: accessory ? 12 : 6 }
}
export function template(start: string): Cycle {
  return {
    start,
    phase: '增肌',
    days: [
      [0, 1, 9],
      [2, 3, 8],
      [4, 5, 10],
      [],
      [0, 1],
      [4, 5],
      [],
      [0, 1, 9],
      [2, 3, 8],
      [4, 5, 10],
      [],
      [0, 1],
      [6, 7, 10],
      [],
    ].map((d) => d.map(target)),
  }
}
export const shift = (day: string, n: number) => dayAt(n, Date.parse(day))
export function currentBlock(start: string, today: string) {
  const elapsed = Math.max(0, (Date.parse(today) - Date.parse(start)) / 86400000)
  return {
    index: elapsed % 14,
    first: shift(start, elapsed - (elapsed % 14)),
    number: Math.floor(elapsed / 14) + 1,
  }
}
export function completedSets(task: Entry, rows: Training[]) {
  return rows.reduce(
    (sum, r) =>
      sum +
      (!r.demo && r.exercise === task.exercise && r.kg >= task.kg && r.reps >= task.reps
        ? r.sets
        : 0),
    0,
  )
}
export function epley(kg: number, reps: number) {
  if (reps < 1 || reps > 10) return null
  return reps === 1 ? kg : Math.round(kg * (1 + reps / 30) * 10) / 10
}
function daily(rows: Training[]) {
  const result = new Map<string, Training[]>()
  for (const r of rows) {
    if (!result.has(r.day)) result.set(r.day, [])
    result.get(r.day)!.push(r)
  }
  return Array.from(result).sort(([a], [b]) => a.localeCompare(b))
}
export function performance(rows: Training[], name: string) {
  const items = rows.filter((r) => r.exercise === name)
  const history = daily(items).map(([day, list]) => ({
    day,
    load: Math.max(...list.map((r) => r.kg)),
    sets: list.reduce((n, r) => n + r.sets, 0),
    total: list.reduce((n, r) => n + volume(r), 0),
    estimate: Math.max(0, ...list.map((r) => epley(r.kg, r.reps) ?? 0)) || null,
  }))
  return {
    history,
    max: Math.max(0, ...items.map((r) => r.kg)),
    single: Math.max(0, ...items.filter((r) => r.reps === 1).map((r) => r.kg)),
    best: Math.max(0, ...history.map((h) => h.estimate ?? 0)),
  }
}
// A double progression check compares the same load across distinct dates.
export function progression(rows: Training[], name: string) {
  const days = daily(rows.filter((r) => r.exercise === name))
  const last = days.at(-1)
  if (!last) return '还没有该动作的记录。'
  const count = (list: Training[], kg: number, min: number) =>
    list.filter((r) => r.kg === kg && r.reps >= min).reduce((n, r) => n + r.sets, 0)
  const loads = [...new Set(last[1].map((r) => r.kg))].sort((a, b) => b - a)
  const load = loads.find((k) => count(last[1], k, 6) >= 4)
  if (!load) return '最近一次没有同重量完成 4 组 × 6 次，暂不判断加重。'
  const good = count(last[1], load, 8)
  if (good < 4)
    return load + ' kg 已完成 4 × 6，达到 8 次的有 ' + good + ' 组。下一目标为同重量 4 × 8。'
  if (count(days.at(-2)?.[1] ?? [], load, 8) < 4)
    return load + ' kg 已完成 4 × 8。再用一次独立训练确认。'
  return load + ' kg 连续两次完成 4 × 8，已满足加重条件。可按器械最小增量调整，再从 4 × 6 记录。'
}
export function weightWeeks(data: WeighIn[], today: string) {
  const summary = (end: string) => {
    const list = data.filter((x) => x.day >= shift(end, -6) && x.day <= end)
    return {
      count: list.length,
      mean: list.length ? list.reduce((n, x) => n + x.kg, 0) / list.length : null,
    }
  }
  const now = summary(today),
    previous = summary(shift(today, -7))
  return {
    now,
    previous,
    delta: now.mean !== null && previous.mean !== null ? now.mean - previous.mean : null,
  }
}
