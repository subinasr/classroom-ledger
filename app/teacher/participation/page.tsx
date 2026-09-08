import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import type { ClassSession } from '@/lib/types'

export default async function ParticipationIndexPage() {
  const supabase = await createClient()
  const { data: sessions } = await supabase
    .from('class_sessions')
    .select('*')
    .order('session_date', { ascending: false })

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Participation
      </h1>
      <ul className="card divide-y divide-line">
        {(sessions as ClassSession[] | null)?.map((session) => (
          <li key={session.id} className="px-4 py-3">
            <Link
              href={`/teacher/participation/${session.id}`}
              className="font-mono text-sm font-medium text-ink hover:text-accent"
            >
              {session.session_date}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
