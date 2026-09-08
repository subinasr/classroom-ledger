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
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Assignments
      </h1>
      {error && <p className="banner-error">{error}</p>}
      <form action={addAssignment} className="mb-6 flex gap-2">
        <input name="title" placeholder="Assignment title" required className="field" />
        <button type="submit" className="btn-primary">
          Add
        </button>
      </form>
      <ul className="card divide-y divide-line">
        {(assignments as Assignment[] | null)?.map((assignment) => (
          <li key={assignment.id} className="px-4 py-3">
            <Link
              href={`/teacher/assignments/${assignment.id}`}
              className="font-medium text-ink hover:text-accent"
            >
              {assignment.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
