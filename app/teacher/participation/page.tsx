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
      <h1 className="mb-4 text-lg font-semibold">Participation</h1>
      <ul className="divide-y rounded border bg-white">
        {(sessions as ClassSession[] | null)?.map((session) => (
          <li key={session.id} className="px-4 py-2">
            <Link href={`/teacher/participation/${session.id}`} className="underline">
              {session.session_date}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
