export const groups = ['胸部', '背部', '肩部', '腿部', '手臂', '核心'] as const
export type Group = (typeof groups)[number]
export const exercises = [
  ['杠铃卧推', '胸部', 80],
  ['上斜哑铃卧推', '胸部', 50],
  ['杠铃划船', '背部', 65],
  ['高位下拉', '背部', 55],
  ['坐姿推肩', '肩部', 40],
  ['哑铃侧平举', '肩部', 15],
  ['杠铃深蹲', '腿部', 95],
  ['罗马尼亚硬拉', '腿部', 85],
  ['哑铃弯举', '手臂', 25],
  ['绳索下压', '手臂', 25],
  ['绳索卷腹', '核心', 30],
] as const
export type Entry = { exercise: string; kg: number; reps: number; sets: number }
export type Training = Entry & { id: number; day: string; demo: number }
export function isEntry(value: unknown): value is Entry {
  if (!value || typeof value !== 'object') return false
  const { exercise, kg, reps, sets } = value as Entry
  return (
    exercises.some(([name]) => name === exercise) &&
    typeof kg === 'number' &&
    kg > 0 &&
    kg <= 600 &&
    Number.isInteger(kg * 4) &&
    Number.isInteger(reps) &&
    reps > 0 &&
    reps <= 100 &&
    Number.isInteger(sets) &&
    sets > 0 &&
    sets <= 30
  )
}
export function groupOf(row: Entry): Group {
  return exercises.find(([name]) => name === row.exercise)![1]
}
export function dayAt(offset = 0, now = Date.now()) {
  return new Date(now + 8 * 3600000 + offset * 86400000).toISOString().slice(0, 10)
}
export function volume(row: Entry) {
  return row.kg * row.reps * row.sets
}
export function summarize(rows: Training[], period: number, today = dayAt()) {
  const byGroup = Object.fromEntries(groups.map((g) => [g, 0])) as Record<Group, number>
  const days = Array.from({ length: period }, (_, i) => dayAt(i - period + 1, Date.parse(today)))
  const bars = days.map((day) => ({ day, total: 0 }))
  let total = 0,
    sets = 0
  for (const row of rows) {
    const bar = bars.find((b) => b.day === row.day)
    if (!bar) continue
    byGroup[groupOf(row)] += row.sets
    sets += row.sets
    total += volume(row)
    bar.total += volume(row)
  }
  return { byGroup, bars, total, sets, active: bars.filter((b) => b.total > 0).length }
}

export type Profile = {
  name: string
  height: number
  weight: number
  goal: number
  includeDemo: boolean
}
export const initial: Profile = { name: '训练者', height: 0, weight: 0, goal: 5, includeDemo: true }
export function validProfile(value: unknown): value is Profile {
  if (!value || typeof value !== 'object') return false
  const { name, height, weight, goal, includeDemo } = value as Profile
  return (
    typeof name === 'string' &&
    name.trim().length > 0 &&
    name.length <= 16 &&
    Number.isFinite(height) &&
    height >= 0 &&
    height <= 270 &&
    Number.isFinite(weight) &&
    weight >= 0 &&
    weight <= 500 &&
    Number.isInteger(goal) &&
    goal >= 1 &&
    goal <= 7 &&
    typeof includeDemo === 'boolean'
  )
}
export const fmt = (n: number) => n.toLocaleString('en-US')
export function report(rows: Training[], today: string, goal: number) {
  const now = summarize(rows, 7, today)
  const prev = summarize(rows, 7, dayAt(-7, Date.parse(today)))
  const delta = now.total - prev.total
  const main = [...groups].sort((a, b) => now.byGroup[b] - now.byGroup[a])[0]
  return [
    now.active
      ? '近 7 天训练了 ' +
        now.active +
        ' 天，共 ' +
        now.sets +
        ' 组。' +
        (now.active >= goal
          ? '已达到每周 ' + goal + ' 天的个人目标。'
          : '距离每周目标还差 ' + (goal - now.active) + ' 天。')
      : '近 7 天还没有训练记录，先记录一次训练再查看分布。',
    '总容量为 ' +
      fmt(now.total) +
      ' kg。' +
      (prev.total
        ? '与前 7 天相比' +
          (delta === 0
            ? '持平。'
            : (delta > 0 ? '增加 ' : '减少 ') + fmt(Math.abs(delta)) + ' kg。')
        : '前 7 天没有可对比的记录。'),
    now.sets
      ? main +
        '的累计组数最多，共 ' +
        now.byGroup[main] +
        ' 组，占 ' +
        Math.round((now.byGroup[main] / now.sets) * 100) +
        '%。可在肌群地图中核对动作。'
      : '记录后可查看主练肌群占比。',
  ]
}
