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
  ['悍马机卧推', '胸部', 1],
  ['上斜杠铃卧推', '胸部', 1],
  ['蝴蝶机飞鸟', '胸部', 1],
  ['站姿器械下夹', '胸部', 1],
  ['平板哑铃卧推', '胸部', 1],
  ['下斜杠铃卧推', '胸部', 1],
  ['下斜哑铃卧推', '胸部', 1],
  ['史密斯机卧推', '胸部', 1],
  ['上斜史密斯机卧推', '胸部', 1],
  ['坐姿器械推胸', '胸部', 1],
  ['上斜器械推胸', '胸部', 1],
  ['下斜器械推胸', '胸部', 1],
  ['绳索夹胸', '胸部', 1],
  ['低位绳索夹胸', '胸部', 1],
  ['高位绳索夹胸', '胸部', 1],
  ['平板哑铃飞鸟', '胸部', 1],
  ['上斜哑铃飞鸟', '胸部', 1],
  ['窄握俯卧撑', '胸部', 1],
  ['俯卧撑', '胸部', 1],
  ['上斜俯卧撑', '胸部', 1],
  ['双杠臂屈伸（胸）', '胸部', 1],
  ['单臂绳索夹胸', '胸部', 1],
  ['地板卧推', '胸部', 1],
  ['暂停卧推', '胸部', 1],
  ['窄握杠铃卧推', '胸部', 1],
  ['绳索直臂下压', '背部', 1],
  ['拉杆坐姿划船 (窄握)', '背部', 1],
  ['宽握反手下拉', '背部', 1],
  ['拉杆坐姿划船 (宽握)', '背部', 1],
  ['引体向上', '背部', 1],
  ['反手引体向上', '背部', 1],
  ['中立握引体向上', '背部', 1],
  ['辅助引体向上', '背部', 1],
  ['负重引体向上', '背部', 1],
  ['单臂哑铃划船', '背部', 1],
  ['胸托哑铃划船', '背部', 1],
  ['T杠划船', '背部', 1],
  ['胸托T杠划船', '背部', 1],
  ['器械划船', '背部', 1],
  ['悍马机划船', '背部', 1],
  ['单臂器械划船', '背部', 1],
  ['坐姿绳索划船', '背部', 1],
  ['单臂绳索划船', '背部', 1],
  ['宽握高位下拉', '背部', 1],
  ['窄握高位下拉', '背部', 1],
  ['反手高位下拉', '背部', 1],
  ['单臂高位下拉', '背部', 1],
  ['跪姿高位下拉', '背部', 1],
  ['哑铃上拉', '背部', 1],
  ['杠铃硬拉', '背部', 1],
  ['架上硬拉', '背部', 1],
  ['俯身杠铃划船', '背部', 1],
  ['潘德雷划船', '背部', 1],
  ['蝴蝶机反向飞鸟', '肩部', 1],
  ['史密斯机推举', '肩部', 1],
  ['站姿器械侧平举', '肩部', 1],
  ['侧平举', '肩部', 1],
  ['站姿杠铃推举', '肩部', 1],
  ['坐姿哑铃推举', '肩部', 1],
  ['站姿哑铃推举', '肩部', 1],
  ['坐姿杠铃推举', '肩部', 1],
  ['阿诺德推举', '肩部', 1],
  ['器械推肩', '肩部', 1],
  ['悍马机推肩', '肩部', 1],
  ['绳索侧平举', '肩部', 1],
  ['单臂绳索侧平举', '肩部', 1],
  ['俯身哑铃飞鸟', '肩部', 1],
  ['绳索反向飞鸟', '肩部', 1],
  ['面拉', '肩部', 1],
  ['哑铃前平举', '肩部', 1],
  ['杠铃前平举', '肩部', 1],
  ['绳索前平举', '肩部', 1],
  ['杠铃直立划船', '肩部', 1],
  ['哑铃直立划船', '肩部', 1],
  ['哑铃耸肩', '肩部', 1],
  ['杠铃耸肩', '肩部', 1],
  ['史密斯机耸肩', '肩部', 1],
  ['杠铃前蹲', '腿部', 1],
  ['高杠深蹲', '腿部', 1],
  ['低杠深蹲', '腿部', 1],
  ['史密斯机深蹲', '腿部', 1],
  ['哈克深蹲', '腿部', 1],
  ['倒蹬机腿举', '腿部', 1],
  ['水平腿举', '腿部', 1],
  ['单腿腿举', '腿部', 1],
  ['保加利亚分腿蹲', '腿部', 1],
  ['哑铃弓步蹲', '腿部', 1],
  ['杠铃弓步蹲', '腿部', 1],
  ['反向弓步蹲', '腿部', 1],
  ['高脚杯深蹲', '腿部', 1],
  ['哑铃深蹲', '腿部', 1],
  ['箱式深蹲', '腿部', 1],
  ['暂停深蹲', '腿部', 1],
  ['相扑硬拉', '腿部', 1],
  ['哑铃罗马尼亚硬拉', '腿部', 1],
  ['单腿罗马尼亚硬拉', '腿部', 1],
  ['杠铃臀推', '腿部', 1],
  ['史密斯机臀推', '腿部', 1],
  ['器械臀推', '腿部', 1],
  ['臀桥', '腿部', 1],
  ['绳索后踢腿', '腿部', 1],
  ['腿屈伸', '腿部', 1],
  ['单腿腿屈伸', '腿部', 1],
  ['坐姿腿弯举', '腿部', 1],
  ['俯卧腿弯举', '腿部', 1],
  ['站姿腿弯举', '腿部', 1],
  ['髋外展', '腿部', 1],
  ['髋内收', '腿部', 1],
  ['坐姿髋内收', '腿部', 1],
  ['哑铃保加利亚蹲', '腿部', 1],
  ['腿弯举', '腿部', 1],
  ['站姿提踵', '腿部', 1],
  ['坐姿提踵', '腿部', 1],
  ['腿举机提踵', '腿部', 1],
  ['台阶上步', '腿部', 1],
  ['锤式弯举', '手臂', 1],
  ['直杆绳索下压', '手臂', 1],
  ['绳索弯举', '手臂', 1],
  ['站姿杠铃弯举', '手臂', 1],
  ['EZ杠弯举', '手臂', 1],
  ['反握杠铃弯举', '手臂', 1],
  ['上斜哑铃弯举', '手臂', 1],
  ['牧师凳弯举', '手臂', 1],
  ['哑铃集中弯举', '手臂', 1],
  ['交替哑铃弯举', '手臂', 1],
  ['绳索锤式弯举', '手臂', 1],
  ['器械弯举', '手臂', 1],
  ['单臂绳索弯举', '手臂', 1],
  ['过头绳索臂屈伸', '手臂', 1],
  ['仰卧杠铃臂屈伸', '手臂', 1],
  ['仰卧哑铃臂屈伸', '手臂', 1],
  ['坐姿哑铃颈后臂屈伸', '手臂', 1],
  ['单臂哑铃颈后臂屈伸', '手臂', 1],
  ['V杆下压', '手臂', 1],
  ['反握绳索下压', '手臂', 1],
  ['单臂绳索下压', '手臂', 1],
  ['双杠臂屈伸（三头）', '手臂', 1],
  ['器械臂屈伸', '手臂', 1],
  ['哑铃臂屈伸', '手臂', 1],
  ['腕弯举', '手臂', 1],
  ['反向腕弯举', '手臂', 1],
  ['器械卷腹', '核心', 1],
  ['负重卷腹', '核心', 1],
  ['仰卧举腿', '核心', 1],
  ['悬垂举腿', '核心', 1],
  ['悬垂屈膝', '核心', 1],
  ['反向卷腹', '核心', 1],
  ['健腹轮', '核心', 1],
  ['平板支撑', '核心', 1],
  ['侧平板支撑', '核心', 1],
  ['俄罗斯转体', '核心', 1],
  ['绳索伐木', '核心', 1],
  ['帕洛夫推', '核心', 1],
  ['死虫式', '核心', 1],
  ['鸟狗式', '核心', 1],
  ['背伸', '核心', 1],
  ['器械转体', '核心', 1],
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
  age?: number
  sex?: 'M' | 'F' | '' 
  name: string
  height: number
  weight: number
  goal: number
  includeDemo: boolean
}
export const initial: Profile = { name: '训练者', height: 0, weight: 0, goal: 5, includeDemo: true }
export function validProfile(value: unknown): value is Profile {
  if (!value || typeof value !== 'object') return false
  const { name, height, weight, goal, includeDemo, age, sex } = value as Profile
  if (age !== undefined && (!Number.isInteger(age) || age < 0 || age > 120)) return false
  if (sex !== undefined && !['M','F',''].includes(sex)) return false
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

export function resting(height:number, kg:number, age?:number, sex?:Profile['sex']) {
  if (!age || age<19 || age>78 || !sex || !height || !kg) return null
  const kcal = Math.round(9.99*kg+6.25*height-4.92*age+(sex==='M'?5:-161))
  return kcal>0 ? kcal : null
}
