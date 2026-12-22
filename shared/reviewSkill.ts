import { dayAt, type Training } from './training.ts'
import { executeCoachTool } from './coachTools.ts'

// A fixed read-only sequence. Both windows must use the same data source.
export function reviewTraining(rows: Training[], today: string, days: 7 | 14 | 30) {
  const from = dayAt(1 - days, Date.parse(today))
  const previousFrom = dayAt(1 - 2 * days, Date.parse(today))
  const window = rows.filter(r => r.day >= previousFrom && r.day <= today)
  const example = window.length > 0 && window.every(r => !!r.demo)
  const selected = window.filter(r => !!r.demo === example)
  const current = selected.filter(r => r.day >= from)
  const previous = selected.filter(r => r.day < from)
  const volume = executeCoachTool('get_training_volume', {days}, selected, today).data
  const muscle = executeCoachTool('get_muscle_volume', {days}, selected, today).data
  if (!('totalKg' in volume) || volume.totalKg === undefined || !('distribution' in muscle) || !muscle.distribution) throw Error('Unexpected review result')
  const distribution = muscle.distribution.filter(g => g.sets > 0).sort((a,b) => b.sets-a.sets)
  const trace = ['get_training_volume', 'get_muscle_volume']
  const comparison = current.length && previous.length ? volume.deltaKg : null
  return { from, today, example, trace, distribution, comparison,
    previousKg: previous.length ? volume.previousKg : null,
    totalKg: volume.totalKg, sets: volume.sets, active: volume.trainingDays,
    hiddenDemo: selected.length !== window.length }
}

export function reviewExercise(rows: Training[], today: string, exercise: string, example: boolean) {
  const selected = rows.filter(r => !!r.demo === example)
  const trend = executeCoachTool('get_strength_trend',{exercise},selected,today).data
  const plateau = executeCoachTool('analyze_plateau',{exercise},selected,today).data
  if (!('progression' in trend) || !('status' in plateau)) throw Error('Unexpected strength result')
  return { text: plateau.text, progression: trend.trainingDays ? trend.progression : '',
    trace: ['get_strength_trend','analyze_plateau'] }
}
