import { exercises, report, summarize, type Training } from './training'
import { performance, progression, template, phases, shift, type Cycle } from './performance'
export function advice(
  q: string,
  rows: Training[],
  today: string,
  goal: number,
  cycle: Cycle | null,
  last = '',
) {
  const phase = phases.find((p) => q.includes(p)) ?? cycle?.phase ?? '维持'
  const name =
    exercises.find(([n]) => q.includes(n))?.[0] ??
    (/卧推/.test(q)
      ? '杠铃卧推'
      : /深蹲/.test(q)
        ? '杠铃深蹲'
        : /划船/.test(q)
          ? '杠铃划船'
          : last || '杠铃卧推')
  const personal=rows.filter(r=>!r.demo)
  const recent = (personal.length?personal:rows).filter((r) => r.day >= shift(today, -29))
  const stats = performance(recent, name)
  const valid = stats.history.filter((h) => h.estimate !== null).slice(-3)
  const flat = valid.length === 3 && valid.every((h) => h.estimate! <= valid[0].estimate!)
  const review = report(rows, today, goal)
  const strength =
    (recent.some(r=>r.demo)?'【示例】':'【个人】') + name +
    '近 30 天 · ' +
    (stats.max
      ? '最大记录 ' +
        stats.max +
        ' kg，最高 e1RM ' +
        (stats.best ? stats.best + ' kg' : '暂无') +
        '。' +
        (flat ? '最近三个有效训练日估算值未突破首日，需结合疲劳和动作标准复核。' : '') +
        progression(recent, name)
      : '暂无记录。')
  const summary = {
    phase,
    review,
    strength,
    sets: summarize(rows, 7, today).byGroup,
    example: rows.some((r) => r.demo),
  }
  let plan: Cycle | null = null
  let text = /周报|总结|容量|本周/.test(q)
    ? review.join('\n')
    : /卧推|深蹲|划船|停滞|加重|进步|力量|推肩|下拉|弯举|平举|硬拉|卷腹|下压/.test(q)
      ? strength
      : '离线可分析周报、卧推加重和训练计划。试试“每周四练，减脂，肩部优先”。'
  if (/计划|安排|[一二三四五六七1-7]练/.test(q) && !(/频率|几练|几次|力竭|多少组/.test(q) && !/计划|安排/.test(q))) {
    const token = q.match(/([一二三四五六七1-7])\s*练/)?.[1]
    const n = token ? Number(token) || '一二三四五六七'.indexOf(token) + 1 : goal
    plan = template(today)
    plan.phase = phase
    const pool = plan.days.filter((d) => d.length)
    const preferred = /肩/.test(q)
      ? '坐姿推肩'
      : /胸/.test(q)
        ? '杠铃卧推'
        : /腿/.test(q)
          ? '杠铃深蹲'
          : /背/.test(q)
            ? '杠铃划船'
            : ''
    const primary = [pool[0], pool[1], pool[2], pool[9]]
    if (preferred)
      primary.sort(
        (a, b) => Number(b[0].exercise === preferred) - Number(a[0].exercise === preferred),
      )
    const schedule = [...primary, ...primary.slice(0, 3)]
    plan.days = Array.from({ length: 14 }, () => [])
    for (let i = 0; i < n * 2; i++) {
      const slot = i % n
      const day = schedule[n < 4 ? i % 4 : slot]
      plan.days[Math.floor((i * 7) / n)] = day.map((t) => ({
        ...t,
        kg: recent.find((r) => !r.demo && r.exercise === t.exercise)?.kg ?? t.kg,
      }))
    }
    text =
      '已生成' +
      phase +
      '阶段每周 ' +
      n +
      ' 练草案。优先安排' +
      plan.days[0][0].exercise +
      '。重量采用最近个人记录或模板示例，应用前请核对。'
  }
  return { name, summary, plan, text }
}
