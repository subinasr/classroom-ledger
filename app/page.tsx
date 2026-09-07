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
  const nextSession = ((sessions as ClassSession[] | null) ?? []).find(
    (session) => session.session_date >= today
  )

  const ideaByStudent = new Map(
    ((ideas as BusinessIdea[] | null) ?? []).map((idea) => [idea.student_id, idea])
  )

  const roster = buildStudentSummaries(
    (students as Student[] | null) ?? [],
    (grades as GradeEntry[] | null) ?? [],
    (attendance as AttendanceRecord[] | null) ?? [],
    (participation as ParticipationEntry[] | null) ?? [],
    (weights as GradeWeight[] | null) ?? []
  ).map(({ student, finalGrade }) => ({
    student,
    finalGrade,
    idea: ideaByStudent.get(student.id),
  }))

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
              <th className="py-2">Business idea</th>
            </tr>
          </thead>
          <tbody>
            {roster.map(({ student, finalGrade, idea }) => (
              <tr key={student.id} className="border-b">
                <td className="py-2">{student.name}</td>
                <td className="py-2">{finalGrade.toFixed(1)}</td>
                <td className="py-2">{idea?.title || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mb-3 text-lg font-semibold">Materials</h2>
      <ul className="divide-y rounded border bg-white">
        {((materials as Material[] | null) ?? []).map((material) => (
          <li key={material.id} className="px-4 py-2">
            <a href={material.url} target="_blank" rel="noreferrer" className="underline">
              {material.label}
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
