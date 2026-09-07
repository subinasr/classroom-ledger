import { createClient } from '@/lib/supabase/server'
import { buildStudentSummaries } from '@/lib/roster'
import type {
  AttendanceRecord,
  BusinessIdea,
  ClassSession,
  GradeEntry,
  GradeWeight,
  Material,
  ParticipationEntry,
  Student,
} from '@/lib/types'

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
  ] = await Promise.all([
    supabase.from('students').select('*').eq('active', true).order('name'),
    supabase.from('grade_entries').select('*'),
    supabase.from('attendance_records').select('*'),
    supabase.from('participation_entries').select('*'),
    supabase.from('grade_weights').select('*'),
    supabase.from('business_ideas').select('*'),
    supabase.from('class_sessions').select('*').order('session_date', { ascending: true }),
    supabase.from('materials').select('*').order('created_at', { ascending: false }),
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

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-2 text-2xl font-semibold">Class dashboard</h1>
      <p className="mb-6 text-slate-600">
        {nextSession
          ? `Next class: ${nextSession.session_date}${nextSession.notes ? ` — ${nextSession.notes}` : ''}`
          : 'No upcoming class scheduled.'}
      </p>

      <h2 className="mb-3 text-lg font-semibold">Progress</h2>
      <div className="mb-8 overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b text-left text-sm text-slate-500">
              <th className="py-2">Name</th>
              <th className="py-2">Grade</th>
              <th className="py-2">Attendance</th>
              <th className="py-2">Participation</th>
              <th className="py-2">Business idea</th>
            </tr>
          </thead>
          <tbody>
            {roster.map(
              ({
                student,
                finalGrade,
                idea,
                presentCount,
                totalSessions,
                participationScore,
              }) => (
                <tr key={student.id} className="border-b align-top">
                  <td className="py-2">{student.name}</td>
                  <td className="py-2">{finalGrade.toFixed(1)}</td>
                  <td className="py-2">{`${presentCount}/${totalSessions}`}</td>
                  <td className="py-2">{participationScore?.toFixed(1) ?? '—'}</td>
                  <td className="py-2">
                    {idea?.title || '—'}
                    {idea?.description ? (
                      <span className="block text-xs text-slate-500">{idea.description}</span>
                    ) : null}
                  </td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>

      <h2 className="mb-3 text-lg font-semibold">Materials</h2>
      {materialList.length === 0 ? (
        <p className="text-slate-600">No materials posted yet.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {sessionsNewestFirst.map((session) => {
            const sessionMaterials = materialsBySession.get(session.id)
            if (!sessionMaterials || sessionMaterials.length === 0) return null
            return (
              <section key={session.id}>
                <h3 className="mb-2 text-sm font-medium text-slate-600">{session.session_date}</h3>
                <ul className="divide-y rounded border bg-white">
                  {sessionMaterials.map((material) => (
                    <li key={material.id} className="px-4 py-2">
                      <a href={material.url} target="_blank" rel="noreferrer" className="underline">
                        {material.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
          {unattachedMaterials.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-medium text-slate-600">Unattached</h3>
              <ul className="divide-y rounded border bg-white">
                {unattachedMaterials.map((material) => (
                  <li key={material.id} className="px-4 py-2">
                    <a href={material.url} target="_blank" rel="noreferrer" className="underline">
                      {material.label}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  )
}
