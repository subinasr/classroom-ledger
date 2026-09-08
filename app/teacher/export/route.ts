import { createClient } from '@/lib/supabase/server'
import { buildStudentSummaries } from '@/lib/roster'
import type {
  AttendanceRecord,
  GradeEntry,
  GradeWeight,
  ParticipationEntry,
  Student,
} from '@/lib/types'

function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

// Mirrors attendancePercent in lib/grading.ts so the reported percentage
// reconciles with the Final Grade column: present = 1, late = 0.5, absent = 0.
function attendancePercent(records: AttendanceRecord[]): number {
  if (records.length === 0) return 0
  const points = records.reduce((sum, record) => {
    if (record.status === 'present') return sum + 1
    if (record.status === 'late') return sum + 0.5
    return sum
  }, 0)
  return (points / records.length) * 100
}

export async function GET() {
  const supabase = await createClient()

  const [
    { data: students },
    { data: grades },
    { data: attendance },
    { data: participation },
    { data: weights },
  ] = await Promise.all([
    supabase.from('students').select('*').eq('active', true).order('roll_number'),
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

  const header = [
    'Roll #',
    'Name',
    'Final Grade',
    'Attendance %',
    'Sessions Present',
    'Sessions Total',
  ]
  const rows = summaries.map(({ student, finalGrade, attendanceRecords }) => {
    const present = attendanceRecords.filter(
      (record: AttendanceRecord) => record.status !== 'absent'
    ).length

    return [
      String(student.roll_number),
      student.name,
      finalGrade.toFixed(1),
      attendancePercent(attendanceRecords).toFixed(0),
      String(present),
      String(attendanceRecords.length),
    ]
  })

  const csv = [header, ...rows]
    .map((row) => row.map(escapeCsvField).join(','))
    .join('\r\n')

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': 'attachment; filename="classroom-ledger-export.csv"',
    },
  })
}
