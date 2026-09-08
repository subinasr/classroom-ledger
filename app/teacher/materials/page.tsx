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
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Materials
      </h1>
      {error && <p className="banner-error">{error}</p>}
      <form
        action={addMaterial}
        encType="multipart/form-data"
        className="card mb-6 flex flex-col gap-2 p-4"
      >
        <select name="session_id" className="field">
          <option value="">No session</option>
          {(sessions as ClassSession[] | null)?.map((session) => (
            <option key={session.id} value={session.id}>
              {session.session_date}
            </option>
          ))}
        </select>
        <input name="label" placeholder="Label" required className="field" />
        <input name="link" placeholder="Link (Google Drive, etc.)" className="field" />
        <input name="file" type="file" className="field" />
        <button type="submit" className="btn-primary">
          Add material
        </button>
      </form>
      <ul className="card divide-y divide-line">
        {(materials as Material[] | null)?.map((material) => (
          <li key={material.id} className="px-4 py-3">
            <a
              href={material.url}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-ink hover:text-accent"
            >
              {material.label}
            </a>{' '}
            <span className="text-xs text-ink-soft">({material.kind})</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
