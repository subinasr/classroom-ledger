import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { saveGrades } from '@/lib/actions/assignments'
import type { Assignment, GradeEntry, Student } from '@/lib/types'

export default async function AssignmentGradesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { id } = await params
  const { error } = await searchParams
  const supabase = await createClient()

  const { data: assignment } = await supabase.from('assignments').select('*').eq('id', id).single()
  if (!assignment) notFound()

  const { data: students } = await supabase
    .from('students')
    .select('*')
    .eq('active', true)
    .order('roll_number')

  const { data: entries } = await supabase.from('grade_entries').select('*').eq('assignment_id', id)

  const scoreByStudent = new Map(
    ((entries as GradeEntry[] | null) ?? []).map((entry) => [entry.student_id, entry.score])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        {(assignment as Assignment).title} — scores
      </h1>
      {error && <p className="banner-error">{error}</p>}
      <form action={saveGrades.bind(null, id)} className="card flex flex-col divide-y divide-line">
        {(students as Student[] | null)?.map((student) => (
          <label key={student.id} className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-ink">
              <span className="mr-2 font-mono text-sm text-ink-soft">#{student.roll_number}</span>
              {student.name}
            </span>
            <input
              type="number"
              name={`score-${student.id}`}
              min={0}
              max={100}
              step="0.1"
              defaultValue={scoreByStudent.get(student.id) ?? ''}
              className="field w-24 font-mono"
            />
          </label>
        ))}
        <div className="px-4 py-3">
          <button type="submit" className="btn-primary">
            Save grades
          </button>
        </div>
      </form>
    </div>
  )
}
