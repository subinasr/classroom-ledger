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
    .order('name')

  const { data: entries } = await supabase.from('grade_entries').select('*').eq('assignment_id', id)

  const scoreByStudent = new Map(
    ((entries as GradeEntry[] | null) ?? []).map((entry) => [entry.student_id, entry.score])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">{(assignment as Assignment).title} — scores</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <form action={saveGrades.bind(null, id)} className="flex flex-col gap-2">
        {(students as Student[] | null)?.map((student) => (
          <label key={student.id} className="flex items-center justify-between gap-4">
            <span>{student.name}</span>
            <input
              type="number"
              name={`score-${student.id}`}
              min={0}
              max={100}
              step="0.1"
              defaultValue={scoreByStudent.get(student.id) ?? ''}
              className="w-24 rounded border px-2 py-1"
            />
          </label>
        ))}
        <button type="submit" className="mt-4 rounded bg-slate-900 px-3 py-2 text-white">
          Save grades
        </button>
      </form>
    </div>
  )
}
