import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { saveParticipation } from '@/lib/actions/participation'
import type { ClassSession, ParticipationEntry, Student } from '@/lib/types'

export default async function ParticipationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { id } = await params
  const { error } = await searchParams
  const supabase = await createClient()

  const { data: session } = await supabase.from('class_sessions').select('*').eq('id', id).single()
  if (!session) notFound()

  const { data: students } = await supabase
    .from('students')
    .select('*')
    .eq('active', true)
    .order('roll_number')

  const { data: entries } = await supabase
    .from('participation_entries')
    .select('*')
    .eq('session_id', id)

  const scoreByStudent = new Map(
    ((entries as ParticipationEntry[] | null) ?? []).map((entry) => [entry.student_id, entry.score])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Participation — {(session as ClassSession).session_date}
      </h1>
      {error && <p className="banner-error">{error}</p>}
      <form
        action={saveParticipation.bind(null, id)}
        className="card flex flex-col divide-y divide-line"
      >
        {(students as Student[] | null)?.map((student) => (
          <label key={student.id} className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-ink">
              <span className="mr-2 font-mono text-sm text-ink-soft">#{student.roll_number}</span>
              {student.name}
            </span>
            <input
              type="number"
              name={`score-${student.id}`}
              min={0}
              max={100}
              step="0.1"
              defaultValue={scoreByStudent.get(student.id) ?? ''}
              className="field w-24 font-mono"
            />
          </label>
        ))}
        <div className="px-4 py-3">
          <button type="submit" className="btn-primary">
            Save participation
          </button>
        </div>
      </form>
    </div>
  )
}
