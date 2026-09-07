import { describe, expect, it } from 'vitest'
import { computeFinalGrade } from './grading'
import type { GradeWeight } from './types'

const weights: GradeWeight[] = [
  { category: 'assignments', weight_percent: 60 },
  { category: 'attendance', weight_percent: 20 },
  { category: 'participation', weight_percent: 20 },
]

describe('computeFinalGrade', () => {
  it('combines category averages using the given weights', () => {
    const result = computeFinalGrade(
      {
        assignments: [80, 90],
        attendanceStatuses: ['present', 'present', 'absent'],
        participationScores: [100],
      },
      weights
    )

    // assignments avg = 85, attendance = 66.67 (2/3 present), participation = 100
    // (85*60 + 66.67*20 + 100*20) / 100 = 84.33...
    expect(result).toBeCloseTo(84.33, 1)
  })

  it('treats a category with no entries as a zero average, not a missing category', () => {
    const result = computeFinalGrade(
      {
        assignments: [],
        attendanceStatuses: ['present'],
        participationScores: [100],
      },
      weights
    )

    // assignments avg = 0, attendance = 100, participation = 100
    // (0*60 + 100*20 + 100*20) / 100 = 40
    expect(result).toBeCloseTo(40, 1)
  })

  it('counts a late attendance status as half credit', () => {
    const result = computeFinalGrade(
      {
        assignments: [],
        attendanceStatuses: ['late', 'late'],
        participationScores: [],
      },
      [{ category: 'attendance', weight_percent: 100 }]
    )

    expect(result).toBeCloseTo(50, 1)
  })

  it('normalizes against whatever weight is actually set, even if it does not sum to 100', () => {
    const result = computeFinalGrade(
      {
        assignments: [],
        attendanceStatuses: ['present'],
        participationScores: [],
      },
      [{ category: 'attendance', weight_percent: 10 }]
    )

    // Only one category carries any weight, so it should fully determine the grade.
    expect(result).toBeCloseTo(100, 1)
  })

  it('returns 0 when no category carries any weight', () => {
    const result = computeFinalGrade(
      {
        assignments: [80],
        attendanceStatuses: ['present'],
        participationScores: [90],
      },
      [
        { category: 'assignments', weight_percent: 0 },
        { category: 'attendance', weight_percent: 0 },
        { category: 'participation', weight_percent: 0 },
      ]
    )

    expect(result).toBe(0)
  })
})
