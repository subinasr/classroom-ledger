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
    .order('name')

  const { data: records } = await supabase.from('attendance_records').select('*').eq('session_id', id)

  const recordByStudent = new Map(
    ((records as AttendanceRecord[] | null) ?? []).map((record) => [record.student_id, record])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">
        Attendance — {(session as ClassSession).session_date}
      </h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <form action={saveAttendance.bind(null, id)} className="flex flex-col gap-3">
        {(students as Student[] | null)?.map((student) => {
          const existing = recordByStudent.get(student.id)
          return (
            <div key={student.id} className="flex items-center gap-3">
              <span className="w-32">{student.name}</span>
              <select
                name={`status-${student.id}`}
                defaultValue={existing?.status ?? 'present'}
                className="rounded border px-2 py-1"
              >
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="late">Late</option>
              </select>
              <input
                name={`note-${student.id}`}
                placeholder="Note"
                defaultValue={existing?.note ?? ''}
                className="flex-1 rounded border px-2 py-1"
              />
            </div>
          )
        })}
        <button type="submit" className="mt-4 rounded bg-slate-900 px-3 py-2 text-white">
          Save attendance
        </button>
      </form>
    </div>
  )
}
