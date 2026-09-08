import { createClient } from '@/lib/supabase/server'
import { addSession } from '@/lib/actions/sessions'
import type { ClassSession } from '@/lib/types'

export default async function SessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const supabase = await createClient()
  const { data: sessions } = await supabase
    .from('class_sessions')
    .select('*')
    .order('session_date', { ascending: false })

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Class sessions
      </h1>
      {error && <p className="banner-error">{error}</p>}
      <form action={addSession} className="mb-6 flex flex-col gap-2">
        <input name="session_date" type="date" required className="field" />
        <input name="notes" placeholder="Notes (optional)" className="field" />
        <button type="submit" className="btn-primary">
          Add session
        </button>
      </form>
      <ul className="card divide-y divide-line">
        {(sessions as ClassSession[] | null)?.map((session) => (
          <li key={session.id} className="px-4 py-3 font-mono text-sm text-ink">
            {session.session_date}
            {session.notes ? ` — ${session.notes}` : ''}
          </li>
        ))}
      </ul>
    </div>
  )
}
