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
      <h1 className="mb-4 text-lg font-semibold">Roster</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <form action={addStudent} className="mb-6 flex gap-2">
        <input
          name="name"
          placeholder="Student name"
          required
          className="flex-1 rounded border px-3 py-2"
        />
        <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
          Add
        </button>
      </form>
      <ul className="divide-y rounded border bg-white">
        {(students as Student[] | null)?.map((student) => (
          <li key={student.id} className="flex items-center justify-between px-4 py-2">
            <span>{student.name}</span>
            <form action={removeStudent.bind(null, student.id)}>
              <button type="submit" className="text-sm text-red-600">
                Remove
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  )
}
