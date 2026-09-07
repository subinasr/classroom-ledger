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
      <h1 className="mb-4 text-lg font-semibold">Class sessions</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <form action={addSession} className="mb-6 flex flex-col gap-2">
        <input name="session_date" type="date" required className="rounded border px-3 py-2" />
        <input name="notes" placeholder="Notes (optional)" className="rounded border px-3 py-2" />
        <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
          Add session
        </button>
      </form>
      <ul className="divide-y rounded border bg-white">
        {(sessions as ClassSession[] | null)?.map((session) => (
          <li key={session.id} className="px-4 py-2">
            {session.session_date}
            {session.notes ? ` — ${session.notes}` : ''}
          </li>
        ))}
      </ul>
    </div>
  )
}
