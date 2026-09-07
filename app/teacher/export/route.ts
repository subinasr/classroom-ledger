import { createClient } from '@/lib/supabase/server'
import { buildStudentSummaries } from '@/lib/roster'
import type {
  AttendanceRecord,
  GradeEntry,
  GradeWeight,
  ParticipationEntry,
  Student,
} from '@/lib/types'

export async function GET() {
  const supabase = await createClient()

  const [
    { data: students },
    { data: grades },
    { data: attendance },
    { data: participation },
    { data: weights },
  ] = await Promise.all([
    supabase.from('students').select('*').eq('active', true).order('name'),
    supabase.from('grade_entries').select('*'),
    supabase.from('attendance_records').select('*'),
    supabase.from('participation_entries').select('*'),
    supabase.from('grade_weights').select('*'),
  ])

  const summaries = buildStudentSummaries(
    (students as Student[] | null) ?? [],
    (grades as GradeEntry[] | null) ?? [],
    (attendance as AttendanceRecord[] | null) ?? [],
    (participation as ParticipationEntry[] | null) ?? [],
    (weights as GradeWeight[] | null) ?? []
  )

  const header = ['Name', 'Final Grade', 'Attendance %', 'Sessions Present', 'Sessions Total']
  const rows = summaries.map(({ student, finalGrade, attendanceRecords }) => {
    const present = attendanceRecords.filter(
      (record: AttendanceRecord) => record.status !== 'absent'
    ).length

    return [
      student.name,
      finalGrade.toFixed(1),
      attendanceRecords.length ? ((present / attendanceRecords.length) * 100).toFixed(0) : '0',
      String(present),
      String(attendanceRecords.length),
    ]
  })

  const csv = [header, ...rows].map((row) => row.join(',')).join('\n')

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': 'attachment; filename="classroom-ledger-export.csv"',
    },
  })
}
