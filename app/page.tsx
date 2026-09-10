import { createClient } from '@/lib/supabase/server'
import { buildStudentSummaries } from '@/lib/roster'
import { Badge, Wordmark } from '@/components/Badge'
import type {
  Assignment,
  AttendanceRecord,
  BusinessIdea,
  ClassSession,
  GradeEntry,
  GradeWeight,
  Material,
  ParticipationEntry,
  Student,
} from '@/lib/types'

const ATTENDANCE_DOT_CLASS: Record<'present' | 'absent' | 'late' | 'unset', string> = {
  unset: 'bg-line',
  present: 'bg-verified',
  absent: 'bg-siren',
  late: 'bg-accent',
}

export default async function PublicDashboard() {
  const supabase = await createClient()

  const [
    { data: students },
    { data: grades },
    { data: attendance },
    { data: participation },
    { data: weights },
    { data: ideas },
    { data: sessions },
    { data: materials },
    { data: assignments },
  ] = await Promise.all([
    supabase.from('students').select('*').eq('active', true).order('roll_number'),
    supabase.from('grade_entries').select('*'),
    supabase.from('attendance_records').select('*'),
    supabase.from('participation_entries').select('*'),
    supabase.from('grade_weights').select('*'),
    supabase.from('business_ideas').select('*'),
    supabase.from('class_sessions').select('*').order('session_date', { ascending: true }),
    supabase.from('materials').select('*').order('created_at', { ascending: false }),
    supabase.from('assignments').select('*').order('created_at', { ascending: true }),
  ])

  const today = new Date().toISOString().slice(0, 10)
  const sessionList = (sessions as ClassSession[] | null) ?? []
  const nextSession = sessionList.find((session) => session.session_date >= today)

  const ideaByStudent = new Map(
    ((ideas as BusinessIdea[] | null) ?? []).map((idea) => [idea.student_id, idea])
  )

  const sessionDateById = new Map(sessionList.map((session) => [session.id, session.session_date]))

  // Latest participation score per student, "latest" meaning the entry whose
  // session has the most recent session_date.
  const latestParticipationByStudent = new Map<string, { date: string; score: number }>()
  for (const entry of (participation as ParticipationEntry[] | null) ?? []) {
    const date = sessionDateById.get(entry.session_id)
    if (!date) continue
    const current = latestParticipationByStudent.get(entry.student_id)
    if (!current || date > current.date) {
      latestParticipationByStudent.set(entry.student_id, { date, score: entry.score })
    }
  }

  const roster = buildStudentSummaries(
    (students as Student[] | null) ?? [],
    (grades as GradeEntry[] | null) ?? [],
    (attendance as AttendanceRecord[] | null) ?? [],
    (participation as ParticipationEntry[] | null) ?? [],
    (weights as GradeWeight[] | null) ?? []
  ).map(({ student, finalGrade, attendanceRecords }) => ({
    student,
    finalGrade,
    idea: ideaByStudent.get(student.id),
    presentCount: attendanceRecords.filter((record) => record.status !== 'absent').length,
    totalSessions: attendanceRecords.length,
    participationScore: latestParticipationByStudent.get(student.id)?.score,
  }))

  // Materials grouped by session, most-recent session first, with unattached
  // materials collected into their own trailing section.
  const materialList = (materials as Material[] | null) ?? []
  const materialsBySession = new Map<string, Material[]>()
  const unattachedMaterials: Material[] = []
  for (const material of materialList) {
    if (material.session_id) {
      const existing = materialsBySession.get(material.session_id)
      if (existing) existing.push(material)
      else materialsBySession.set(material.session_id, [material])
    } else {
      unattachedMaterials.push(material)
    }
  }
  const sessionsNewestFirst = [...sessionList].reverse()

  const gradeBadgeClass = (grade: number) =>
    grade >= 80 ? 'badge-grade-good' : grade >= 60 ? 'badge-grade-mid' : 'badge-grade-low'

  const studentList = (students as Student[] | null) ?? []
  const assignmentList = (assignments as Assignment[] | null) ?? []

  const attendanceMap = new Map(
    ((attendance as AttendanceRecord[] | null) ?? []).map((record) => [
      `${record.student_id}:${record.session_id}`,
      record.status,
    ])
  )
  const participationMap = new Map(
    ((participation as ParticipationEntry[] | null) ?? []).map((entry) => [
      `${entry.student_id}:${entry.session_id}`,
      entry.score,
    ])
  )
  const gradeMap = new Map(
    ((grades as GradeEntry[] | null) ?? []).map((entry) => [
      `${entry.student_id}:${entry.assignment_id}`,
      entry.score,
    ])
  )

  return (
    <main className="min-h-screen bg-paper">
      <header className="bg-ink">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-6 py-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-3">
            <Badge className="h-8 w-8 text-accent" />
            <Wordmark className="text-xl text-paper sm:text-2xl" />
          </div>
          <p className="font-mono text-sm text-paper/70">
            {nextSession
              ? `Next class: ${nextSession.session_date}${
                  nextSession.notes ? ` — ${nextSession.notes}` : ''
                }`
              : 'No upcoming class scheduled.'}
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-10">
        <h2 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
          Progress
        </h2>
        <div className="mb-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roster.map(
            ({ student, finalGrade, idea, presentCount, totalSessions, participationScore }) => (
              <div key={student.id} className="card flex flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-ink">
                    <span className="mr-2 font-mono text-sm font-normal text-ink-soft">
                      #{student.roll_number}
                    </span>
                    {student.name}
                  </h3>
                  <span className={gradeBadgeClass(finalGrade)}>{finalGrade.toFixed(1)}</span>
                </div>
                <div className="flex gap-4 font-mono text-sm text-ink-soft">
                  <span>{`Attendance ${presentCount}/${totalSessions}`}</span>
                  <span>{`Participation ${participationScore?.toFixed(1) ?? '—'}`}</span>
                </div>
                {idea?.title && (
                  <div className="border-t border-line pt-3">
                    <p className="text-sm font-semibold text-ink">{idea.title}</p>
                    {idea.description && (
                      <p className="mt-1 text-sm text-ink-soft">{idea.description}</p>
                    )}
                  </div>
                )}
              </div>
            )
          )}
        </div>

        <h2 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
          Attendance
        </h2>
        {sessionList.length === 0 ? (
          <p className="mb-12 text-ink-soft">No sessions yet.</p>
        ) : (
          <div className="card mb-12 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="sticky left-0 bg-paper-raised px-4 py-2 text-left font-mono text-xs text-ink-soft">
                    Student
                  </th>
                  {sessionList.map((session) => (
                    <th
                      key={session.id}
                      className="px-2 py-2 text-center font-mono text-xs text-ink-soft"
                    >
                      {session.session_date.slice(5)}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-center font-mono text-xs text-ink-soft">Present</th>
                </tr>
              </thead>
              <tbody>
                {studentList.map((student) => {
                  const presentCount = sessionList.filter((session) => {
                    const status = attendanceMap.get(`${student.id}:${session.id}`)
                    return status && status !== 'absent'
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
                        const status =
                          (attendanceMap.get(`${student.id}:${session.id}`) as
                            | 'present'
                            | 'absent'
                            | 'late'
                            | undefined) ?? 'unset'
                        return (
                          <td key={session.id} className="px-2 py-2 text-center">
                            <span
                              title={status === 'unset' ? 'Not recorded' : status}
                              className={`mx-auto inline-block h-3 w-3 rounded-full ${ATTENDANCE_DOT_CLASS[status]}`}
                            />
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

        <h2 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
          Participation
        </h2>
        {sessionList.length === 0 ? (
          <p className="mb-12 text-ink-soft">No sessions yet.</p>
        ) : (
          <div className="card mb-12 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="sticky left-0 bg-paper-raised px-4 py-2 text-left font-mono text-xs text-ink-soft">
                    Student
                  </th>
                  {sessionList.map((session) => (
                    <th
                      key={session.id}
                      className="px-2 py-2 text-center font-mono text-xs text-ink-soft"
                    >
                      {session.session_date.slice(5)}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-center font-mono text-xs text-ink-soft">Avg</th>
                </tr>
              </thead>
              <tbody>
                {studentList.map((student) => {
                  const scores = sessionList
                    .map((session) => participationMap.get(`${student.id}:${session.id}`))
                    .filter((score): score is number => score !== undefined)
                  const avg = scores.length
                    ? (scores.reduce((sum, s) => sum + s, 0) / scores.length).toFixed(1)
                    : '—'

                  return (
                    <tr key={student.id} className="border-b border-line last:border-b-0">
                      <td className="sticky left-0 whitespace-nowrap bg-paper-raised px-4 py-2 text-ink">
                        <span className="mr-2 font-mono text-xs text-ink-soft">
                          #{student.roll_number}
                        </span>
                        {student.name}
                      </td>
                      {sessionList.map((session) => (
                        <td key={session.id} className="px-2 py-2 text-center font-mono text-ink">
                          {participationMap.get(`${student.id}:${session.id}`)?.toFixed(1) ?? '—'}
                        </td>
                      ))}
                      <td className="px-3 py-2 text-center font-mono text-ink">{avg}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <h2 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
          Assignments
        </h2>
        {assignmentList.length === 0 ? (
          <p className="mb-12 text-ink-soft">No assignments yet.</p>
        ) : (
          <div className="card mb-12 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="sticky left-0 bg-paper-raised px-4 py-2 text-left font-mono text-xs text-ink-soft">
                    Student
                  </th>
                  {assignmentList.map((assignment) => (
                    <th
                      key={assignment.id}
                      className="max-w-[8rem] truncate px-2 py-2 text-center font-mono text-xs text-ink-soft"
                      title={assignment.title}
                    >
                      {assignment.title}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-center font-mono text-xs text-ink-soft">Avg</th>
                </tr>
              </thead>
              <tbody>
                {studentList.map((student) => {
                  const scores = assignmentList
                    .map((assignment) => gradeMap.get(`${student.id}:${assignment.id}`))
                    .filter((score): score is number => score !== undefined)
                  const avg = scores.length
                    ? (scores.reduce((sum, s) => sum + s, 0) / scores.length).toFixed(1)
                    : '—'

                  return (
                    <tr key={student.id} className="border-b border-line last:border-b-0">
                      <td className="sticky left-0 whitespace-nowrap bg-paper-raised px-4 py-2 text-ink">
                        <span className="mr-2 font-mono text-xs text-ink-soft">
                          #{student.roll_number}
                        </span>
                        {student.name}
                      </td>
                      {assignmentList.map((assignment) => (
                        <td key={assignment.id} className="px-2 py-2 text-center font-mono text-ink">
                          {gradeMap.get(`${student.id}:${assignment.id}`)?.toFixed(1) ?? '—'}
                        </td>
                      ))}
                      <td className="px-3 py-2 text-center font-mono text-ink">{avg}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <h2 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
          Materials
        </h2>
        {materialList.length === 0 ? (
          <p className="text-ink-soft">No materials posted yet.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {sessionsNewestFirst.map((session) => {
              const sessionMaterials = materialsBySession.get(session.id)
              if (!sessionMaterials || sessionMaterials.length === 0) return null
              return (
                <div key={session.id} className="card p-5">
                  <h3 className="mb-3 font-mono text-sm font-medium text-ink-soft">
                    {session.session_date}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {sessionMaterials.map((material) => (
                      <a
                        key={material.id}
                        href={material.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-ink transition hover:border-accent hover:text-accent"
                      >
                        {material.label}
                      </a>
                    ))}
                  </div>
                </div>
              )
            })}
            {unattachedMaterials.length > 0 && (
              <div className="card p-5">
                <h3 className="mb-3 font-mono text-sm font-medium text-ink-soft">Unattached</h3>
                <div className="flex flex-wrap gap-2">
                  {unattachedMaterials.map((material) => (
                    <a
                      key={material.id}
                      href={material.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-ink transition hover:border-accent hover:text-accent"
                    >
                      {material.label}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
