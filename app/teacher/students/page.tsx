import { createClient } from '@/lib/supabase/server'
import { addStudent, removeStudent, updateStudent } from '@/lib/actions/students'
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
    .order('roll_number')

  // roll_number is unique across all students regardless of active status,
  // so the next suggested value must account for removed students too.
  const { data: highestRollNumber } = await supabase
    .from('students')
    .select('roll_number')
    .order('roll_number', { ascending: false })
    .limit(1)
    .maybeSingle()

  const nextRollNumber = (highestRollNumber?.roll_number ?? 0) + 1

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Roster
      </h1>
      {error && <p className="banner-error">{error}</p>}
      <form action={addStudent} className="mb-6 flex gap-2">
        <input
          name="roll_number"
          type="number"
          defaultValue={nextRollNumber}
          required
          className="field w-24 font-mono"
        />
        <input name="name" placeholder="Student name" required className="field flex-1" />
        <button type="submit" className="btn-primary">
          Add
        </button>
      </form>
      <ul className="card divide-y divide-line">
        {(students as Student[] | null)?.map((student) => (
          <li key={student.id} className="flex items-center gap-2 px-4 py-3">
            <form
              action={updateStudent.bind(null, student.id)}
              className="flex flex-1 items-center gap-2"
            >
              <input
                name="roll_number"
                type="number"
                defaultValue={student.roll_number}
                required
                className="field w-20 font-mono"
              />
              <input name="name" defaultValue={student.name} required className="field flex-1" />
              <button type="submit" className="btn-secondary">
                Save
              </button>
            </form>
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
