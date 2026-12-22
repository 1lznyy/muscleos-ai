import { isEntry, volume, type Entry } from './training'
import { validDay } from './performance'

export type ImportDay = { day: string; entries: Entry[] }
// The supported interchange is the seven-column CSV exported from image transcription.
export function parseXunji(csv: string, today: string): ImportDay[] {
  const lines = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/)
  const cells = (line: string) => line.split(',').map(x => x.trim().replace(/^"([^"]*)"$/, '$1'))
  if (cells(lines[0] ?? '').join(',') !== '日期,动作,组号,重量kg,次数,容量kg,已完成')
    throw Error('CSV 表头不匹配，请使用训记迁移格式。')
  const days = new Map<string, Entry[]>()
  const seen = new Set<string>()
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue
    const [day, exercise, index, kg, reps, total, completed, ...rest] = cells(lines[i])
    if (rest.length || !validDay(day, today) || !/^\d+$/.test(index ?? '') || +index < 1 ||
        !['是', '否'].includes(completed))
      throw Error('第 ' + (i + 1) + ' 行格式有误')
    if (completed === '否' || Number(reps) === 0) continue
    const entry = { exercise, kg: Number(kg), reps: Number(reps), sets: 1 }
    if (!isEntry(entry) || !total || Math.abs(volume(entry) - Number(total)) > 0.001 || !Number.isFinite(Number(total)))
      throw Error('第 ' + (i + 1) + ' 行动作、重量、次数或容量有误')
    const key = JSON.stringify([day, exercise, Number(index)])
    if (seen.has(key)) throw Error('第 ' + (i + 1) + ' 行组号重复')
    seen.add(key)
    const entries = days.get(day) ?? []
    if (entries.length >= 100) throw Error('单日最多支持导入 100 组')
    entries.push(entry)
    days.set(day, entries)
  }
  if (!days.size) throw Error('未找到有效完成组')
  return [...days].map(([day, entries]) => ({ day, entries })).sort((a,b) => a.day.localeCompare(b.day))
}
