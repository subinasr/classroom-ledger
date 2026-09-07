import { createClient } from '@/lib/supabase/server'
import { addMaterial } from '@/lib/actions/materials'
import type { ClassSession, Material } from '@/lib/types'

export default async function MaterialsPage({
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

  const { data: materials } = await supabase
    .from('materials')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">Materials</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <form action={addMaterial} encType="multipart/form-data" className="mb-6 flex flex-col gap-2">
        <select name="session_id" className="rounded border px-3 py-2">
          <option value="">No session</option>
          {(sessions as ClassSession[] | null)?.map((session) => (
            <option key={session.id} value={session.id}>
              {session.session_date}
            </option>
          ))}
        </select>
        <input name="label" placeholder="Label" required className="rounded border px-3 py-2" />
        <input name="link" placeholder="Link (Google Drive, etc.)" className="rounded border px-3 py-2" />
        <input name="file" type="file" className="rounded border px-3 py-2" />
        <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
          Add material
        </button>
      </form>
      <ul className="divide-y rounded border bg-white">
        {(materials as Material[] | null)?.map((material) => (
          <li key={material.id} className="px-4 py-2">
            <a href={material.url} target="_blank" rel="noreferrer" className="underline">
              {material.label}
            </a>{' '}
            <span className="text-xs text-slate-500">({material.kind})</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
