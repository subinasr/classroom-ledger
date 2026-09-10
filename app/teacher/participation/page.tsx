import { createClient } from '@/lib/supabase/server'
import { saveParticipationGrid } from '@/lib/actions/participation'
import type { ClassSession, ParticipationEntry, Student } from '@/lib/types'

export default async function ParticipationGridPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const supabase = await createClient()

  const [{ data: students }, { data: sessions }, { data: entries }] = await Promise.all([
    supabase.from('students').select('*').eq('active', true).order('roll_number'),
    supabase.from('class_sessions').select('*').order('session_date', { ascending: true }),
    supabase.from('participation_entries').select('*'),
  ])

  const studentList = (students as Student[] | null) ?? []
  const sessionList = (sessions as ClassSession[] | null) ?? []
  const scoreMap = new Map(
    ((entries as ParticipationEntry[] | null) ?? []).map((entry) => [
      `${entry.student_id}:${entry.session_id}`,
      entry.score,
    ])
  )

  return (
    <div>
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Participation
      </h1>
      {error && <p className="banner-error">{error}</p>}

      {sessionList.length === 0 ? (
        <p className="text-ink-soft">Add a class session first.</p>
      ) : (
        <form action={saveParticipationGrid}>
          <div className="card overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="sticky left-0 bg-paper-raised px-4 py-2 text-left font-mono text-xs text-ink-soft">
                    Student
                  </th>
                  {sessionList.map((session) => (
                    <th key={session.id} className="px-2 py-2 text-center font-mono text-xs text-ink-soft">
                      {session.session_date.slice(5)}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-center font-mono text-xs text-ink-soft">Avg</th>
                </tr>
              </thead>
              <tbody>
                {studentList.map((student) => {
                  const scores = sessionList
                    .map((session) => scoreMap.get(`${student.id}:${session.id}`))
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
                        <td key={session.id} className="px-1 py-1.5 text-center">
                          <input
                            type="number"
                            name={`score-${student.id}-${session.id}`}
                            min={0}
                            max={100}
                            step="0.1"
                            defaultValue={scoreMap.get(`${student.id}:${session.id}`) ?? ''}
                            className="field w-16 px-1 py-1 text-center font-mono"
                          />
                        </td>
                      ))}
                      <td className="px-3 py-2 text-center font-mono text-ink">{avg}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <button type="submit" className="btn-primary mt-4">
            Save participation
          </button>
        </form>
      )}
    </div>
  )
}
