import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { saveAttendance } from '@/lib/actions/attendance'
import type { AttendanceRecord, ClassSession, Student } from '@/lib/types'

export default async function AttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { id } = await params
  const { error } = await searchParams
  const supabase = await createClient()

  const { data: session } = await supabase.from('class_sessions').select('*').eq('id', id).single()
  if (!session) notFound()

  const { data: students } = await supabase
    .from('students')
    .select('*')
    .eq('active', true)
    .order('roll_number')

  const { data: records } = await supabase.from('attendance_records').select('*').eq('session_id', id)

  const recordByStudent = new Map(
    ((records as AttendanceRecord[] | null) ?? []).map((record) => [record.student_id, record])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Attendance — {(session as ClassSession).session_date}
      </h1>
      {error && <p className="banner-error">{error}</p>}
      <form action={saveAttendance.bind(null, id)} className="card flex flex-col divide-y divide-line">
        {(students as Student[] | null)?.map((student) => {
          const existing = recordByStudent.get(student.id)
          return (
            <div key={student.id} className="flex items-center gap-3 px-4 py-3">
              <span className="w-40 text-ink">
                <span className="mr-2 font-mono text-sm text-ink-soft">#{student.roll_number}</span>
                {student.name}
              </span>
              <select
                name={`status-${student.id}`}
                defaultValue={existing?.status ?? 'present'}
                className="field w-auto"
              >
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="late">Late</option>
              </select>
              <input
                name={`note-${student.id}`}
                placeholder="Note"
                defaultValue={existing?.note ?? ''}
                className="field flex-1"
              />
            </div>
          )
        })}
        <div className="px-4 py-3">
          <button type="submit" className="btn-primary">
            Save attendance
          </button>
        </div>
      </form>
    </div>
  )
}
