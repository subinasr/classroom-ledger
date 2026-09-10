import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { setAttendanceStatus } from '@/lib/actions/attendance'
import type { AttendanceRecord, ClassSession, Student } from '@/lib/types'

type Status = 'present' | 'absent' | 'late'

const NEXT_STATUS: Record<Status | 'unset', Status> = {
  unset: 'present',
  present: 'absent',
  absent: 'late',
  late: 'present',
}

const DOT_CLASS: Record<Status | 'unset', string> = {
  unset: 'bg-line',
  present: 'bg-verified',
  absent: 'bg-siren',
  late: 'bg-accent',
}

export default async function AttendanceGridPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const supabase = await createClient()

  const [{ data: students }, { data: sessions }, { data: records }] = await Promise.all([
    supabase.from('students').select('*').eq('active', true).order('roll_number'),
    supabase.from('class_sessions').select('*').order('session_date', { ascending: true }),
    supabase.from('attendance_records').select('*'),
  ])

  const studentList = (students as Student[] | null) ?? []
  const sessionList = (sessions as ClassSession[] | null) ?? []
  const recordMap = new Map(
    ((records as AttendanceRecord[] | null) ?? []).map((record) => [
      `${record.student_id}:${record.session_id}`,
      record,
    ])
  )

  return (
    <div>
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Attendance
      </h1>
      {error && <p className="banner-error">{error}</p>}
      <p className="mb-4 flex flex-wrap items-center gap-4 text-sm text-ink-soft">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-line" /> Not recorded
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-verified" /> Present
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-siren" /> Absent
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-accent" /> Late
        </span>
        <span>— click a dot to cycle its status</span>
      </p>

      {sessionList.length === 0 ? (
        <p className="text-ink-soft">Add a class session first.</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="sticky left-0 bg-paper-raised px-4 py-2 text-left font-mono text-xs text-ink-soft">
                  Student
                </th>
                {sessionList.map((session) => (
                  <th key={session.id} className="px-2 py-2 text-center">
                    <Link
                      href={`/teacher/attendance/${session.id}`}
                      className="font-mono text-xs text-ink-soft hover:text-accent"
                    >
                      {session.session_date.slice(5)}
                    </Link>
                  </th>
                ))}
                <th className="px-3 py-2 text-center font-mono text-xs text-ink-soft">Present</th>
              </tr>
            </thead>
            <tbody>
              {studentList.map((student) => {
                const presentCount = sessionList.filter((session) => {
                  const record = recordMap.get(`${student.id}:${session.id}`)
                  return record && record.status !== 'absent'
                }).length

                return (
                  <tr key={student.id} className="border-b border-line last:border-b-0">
                    <td className="sticky left-0 whitespace-nowrap bg-paper-raised px-4 py-2 text-ink">
                      <span className="mr-2 font-mono text-xs text-ink-soft">
                        #{student.roll_number}
                      </span>
                      {student.name}
                    </td>
                    {sessionList.map((session) => {
                      const record = recordMap.get(`${student.id}:${session.id}`)
                      const status = (record?.status ?? 'unset') as Status | 'unset'
                      const nextStatus = NEXT_STATUS[status]
                      return (
                        <td key={session.id} className="px-2 py-2 text-center">
                          <form
                            action={setAttendanceStatus.bind(
                              null,
                              student.id,
                              session.id,
                              nextStatus
                            )}
                          >
                            <button
                              type="submit"
                              title={status === 'unset' ? 'Not recorded' : status}
                              className={`mx-auto h-4 w-4 rounded-full transition hover:scale-110 ${DOT_CLASS[status]}`}
                            />
                          </form>
                        </td>
                      )
                    })}
                    <td className="px-3 py-2 text-center font-mono text-ink">
                      {presentCount}/{sessionList.length}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
