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
    .order('name')

  const { data: entries } = await supabase
    .from('participation_entries')
    .select('*')
    .eq('session_id', id)

  const scoreByStudent = new Map(
    ((entries as ParticipationEntry[] | null) ?? []).map((entry) => [entry.student_id, entry.score])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">
        Participation — {(session as ClassSession).session_date}
      </h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <form action={saveParticipation.bind(null, id)} className="flex flex-col gap-2">
        {(students as Student[] | null)?.map((student) => (
          <label key={student.id} className="flex items-center justify-between gap-4">
            <span>{student.name}</span>
            <input
              type="number"
              name={`score-${student.id}`}
              min={0}
              max={100}
              step="0.1"
              defaultValue={scoreByStudent.get(student.id) ?? ''}
              className="w-24 rounded border px-2 py-1"
            />
          </label>
        ))}
        <button type="submit" className="mt-4 rounded bg-slate-900 px-3 py-2 text-white">
          Save participation
        </button>
      </form>
    </div>
  )
}
