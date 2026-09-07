import { computeFinalGrade } from './grading'
import type {
  AttendanceRecord,
  GradeEntry,
  GradeWeight,
  ParticipationEntry,
  Student,
} from './types'

export interface StudentSummary {
  student: Student
  finalGrade: number
  attendanceRecords: AttendanceRecord[]
}

export function buildStudentSummaries(
  students: Student[],
  grades: GradeEntry[],
  attendance: AttendanceRecord[],
  participation: ParticipationEntry[],
  weights: GradeWeight[]
): StudentSummary[] {
  return students.map((student) => {
    const studentGrades = grades.filter((entry) => entry.student_id === student.id)
    const studentAttendance = attendance.filter((record) => record.student_id === student.id)
    const studentParticipation = participation.filter((entry) => entry.student_id === student.id)

    const finalGrade = computeFinalGrade(
      {
        assignments: studentGrades.map((entry) => entry.score),
        attendanceStatuses: studentAttendance.map((record) => record.status),
        participationScores: studentParticipation.map((entry) => entry.score),
      },
      weights
    )

    return { student, finalGrade, attendanceRecords: studentAttendance }
  })
}
