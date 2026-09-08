import { createClient } from '@/lib/supabase/server'
import { addStudent, removeStudent } from '@/lib/actions/students'
import type { Student } from '@/lib/types'

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const supabase = await createClient()
  const { data: students } = await supabase
    .from('students')
    .select('*')
    .eq('active', true)
    .order('name')

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Roster
      </h1>
      {error && <p className="banner-error">{error}</p>}
      <form action={addStudent} className="mb-6 flex gap-2">
        <input name="name" placeholder="Student name" required className="field" />
        <button type="submit" className="btn-primary">
          Add
        </button>
      </form>
      <ul className="card divide-y divide-line">
        {(students as Student[] | null)?.map((student) => (
          <li key={student.id} className="flex items-center justify-between px-4 py-3">
            <span className="text-ink">{student.name}</span>
            <form action={removeStudent.bind(null, student.id)}>
              <button type="submit" className="text-sm font-medium text-siren hover:underline">
                Remove
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  )
}
