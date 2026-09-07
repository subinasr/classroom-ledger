import { createClient } from '@/lib/supabase/server'
import { saveBusinessIdea } from '@/lib/actions/businessIdeas'
import type { BusinessIdea, Student } from '@/lib/types'

export default async function BusinessIdeasPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const supabase = await createClient()
  const { data: students } = await supabase
    .from('students')
    .select('*')
    .eq('active', true)
    .order('name')

  const { data: ideas } = await supabase.from('business_ideas').select('*')

  const ideaByStudent = new Map(
    ((ideas as BusinessIdea[] | null) ?? []).map((idea) => [idea.student_id, idea])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">Business ideas</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <div className="flex flex-col gap-6">
        {(students as Student[] | null)?.map((student) => {
          const idea = ideaByStudent.get(student.id)
          return (
            <form
              key={student.id}
              action={saveBusinessIdea.bind(null, student.id)}
              className="rounded border bg-white p-4"
            >
              <h2 className="mb-2 font-medium">{student.name}</h2>
              <input
                name="title"
                placeholder="Idea title"
                defaultValue={idea?.title ?? ''}
                className="mb-2 w-full rounded border px-3 py-2"
              />
              <textarea
                name="description"
                placeholder="Idea description"
                defaultValue={idea?.description ?? ''}
                rows={3}
                className="mb-2 w-full rounded border px-3 py-2"
              />
              <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
                Save
              </button>
            </form>
          )
        })}
      </div>
    </div>
  )
}
