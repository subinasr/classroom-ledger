import { createClient } from '@/lib/supabase/server'
import { buildStudentSummaries } from '@/lib/roster'
import { Badge, Wordmark } from '@/components/Badge'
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
    supabase.from('students').select('*').eq('active', true).order('roll_number'),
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

  const gradeBadgeClass = (grade: number) =>
    grade >= 80 ? 'badge-grade-good' : grade >= 60 ? 'badge-grade-mid' : 'badge-grade-low'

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
