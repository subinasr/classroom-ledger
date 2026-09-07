import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { addAssignment } from '@/lib/actions/assignments'
import type { Assignment } from '@/lib/types'

export default async function AssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const supabase = await createClient()
  const { data: assignments } = await supabase
    .from('assignments')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">Assignments</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <form action={addAssignment} className="mb-6 flex gap-2">
        <input
          name="title"
          placeholder="Assignment title"
          required
          className="flex-1 rounded border px-3 py-2"
        />
        <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
          Add
        </button>
      </form>
      <ul className="divide-y rounded border bg-white">
        {(assignments as Assignment[] | null)?.map((assignment) => (
          <li key={assignment.id} className="px-4 py-2">
            <Link href={`/teacher/assignments/${assignment.id}`} className="underline">
              {assignment.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
