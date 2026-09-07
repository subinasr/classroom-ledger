import type { GradeCategory, GradeWeight } from './types'

export interface CategoryScores {
  assignments: number[]
  attendanceStatuses: Array<'present' | 'absent' | 'late'>
  participationScores: number[]
}

function average(numbers: number[]): number {
  if (numbers.length === 0) return 0
  return numbers.reduce((sum, n) => sum + n, 0) / numbers.length
}

function attendancePercent(statuses: CategoryScores['attendanceStatuses']): number {
  if (statuses.length === 0) return 0
  const points = statuses.reduce((sum, status) => {
    if (status === 'present') return sum + 1
    if (status === 'late') return sum + 0.5
    return sum
  }, 0)
  return (points / statuses.length) * 100
}

export function computeFinalGrade(scores: CategoryScores, weights: GradeWeight[]): number {
  const weightByCategory = new Map(weights.map((w) => [w.category, w.weight_percent]))

  const categoryAverages: Record<GradeCategory, number> = {
    assignments: average(scores.assignments),
    attendance: attendancePercent(scores.attendanceStatuses),
    participation: average(scores.participationScores),
  }

  const categories = Object.keys(categoryAverages) as GradeCategory[]

  // Weights are never validated to sum to 100 (accepted product decision), so
  // normalize against whatever total weight is actually configured instead of
  // assuming it adds up — otherwise a misconfigured weight set silently
  // produces a misleadingly low or high grade.
  const totalWeight = categories.reduce(
    (sum, category) => sum + (weightByCategory.get(category) ?? 0),
    0
  )

  if (totalWeight === 0) return 0

  const weightedSum = categories.reduce(
    (sum, category) => sum + categoryAverages[category] * (weightByCategory.get(category) ?? 0),
    0
  )

  return weightedSum / totalWeight
}
