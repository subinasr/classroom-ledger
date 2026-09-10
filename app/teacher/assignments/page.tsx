import { createClient } from '@/lib/supabase/server'
import { addAssignment, saveGradesGrid, updateAssignment } from '@/lib/actions/assignments'
import type { Assignment, GradeEntry, Student } from '@/lib/types'

export default async function AssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const supabase = await createClient()

  const [{ data: assignments }, { data: students }, { data: entries }] = await Promise.all([
    supabase.from('assignments').select('*').order('created_at', { ascending: true }),
    supabase.from('students').select('*').eq('active', true).order('roll_number'),
    supabase.from('grade_entries').select('*'),
  ])

  const assignmentList = (assignments as Assignment[] | null) ?? []
  const studentList = (students as Student[] | null) ?? []
  const scoreMap = new Map(
    ((entries as GradeEntry[] | null) ?? []).map((entry) => [
      `${entry.student_id}:${entry.assignment_id}`,
      entry.score,
    ])
  )

  return (
    <div>
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Assignments
      </h1>
      {error && <p className="banner-error">{error}</p>}

      <form action={addAssignment} className="mb-4 flex max-w-lg gap-2">
        <input name="title" placeholder="Assignment title" required className="field" />
        <button type="submit" className="btn-primary">
          Add
        </button>
      </form>
      <ul className="card mb-8 max-w-lg divide-y divide-line">
        {assignmentList.map((assignment) => (
          <li key={assignment.id} className="flex items-center gap-2 px-4 py-3">
            <form
              action={updateAssignment.bind(null, assignment.id)}
              className="flex flex-1 items-center gap-2"
            >
              <input name="title" defaultValue={assignment.title} required className="field flex-1" />
              <button type="submit" className="btn-secondary">
                Save
              </button>
            </form>
          </li>
        ))}
      </ul>

      <h2 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Scores
      </h2>
      {assignmentList.length === 0 ? (
        <p className="text-ink-soft">Add an assignment first.</p>
      ) : (
        <form action={saveGradesGrid}>
          <div className="card overflow-x-auto">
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
                    .map((assignment) => scoreMap.get(`${student.id}:${assignment.id}`))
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
                        <td key={assignment.id} className="px-1 py-1.5 text-center">
                          <input
                            type="number"
                            name={`score-${student.id}-${assignment.id}`}
                            min={0}
                            max={100}
                            step="0.1"
                            defaultValue={scoreMap.get(`${student.id}:${assignment.id}`) ?? ''}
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
            Save scores
          </button>
        </form>
      )}
    </div>
  )
}
