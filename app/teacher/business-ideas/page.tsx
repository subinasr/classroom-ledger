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
    .order('roll_number')

  const { data: ideas } = await supabase.from('business_ideas').select('*')

  const ideaByStudent = new Map(
    ((ideas as BusinessIdea[] | null) ?? []).map((idea) => [idea.student_id, idea])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Business ideas
      </h1>
      {error && <p className="banner-error">{error}</p>}
      <div className="flex flex-col gap-4">
        {(students as Student[] | null)?.map((student) => {
          const idea = ideaByStudent.get(student.id)
          return (
            <form
              key={student.id}
              action={saveBusinessIdea.bind(null, student.id)}
              className="card p-4"
            >
              <h2 className="mb-3 font-display font-bold text-ink">
                <span className="mr-2 font-mono text-sm font-normal text-ink-soft">
                  #{student.roll_number}
                </span>
                {student.name}
              </h2>
              <input
                name="title"
                placeholder="Idea title"
                defaultValue={idea?.title ?? ''}
                className="field mb-2"
              />
              <textarea
                name="description"
                placeholder="Idea description"
                defaultValue={idea?.description ?? ''}
                rows={3}
                className="field mb-3"
              />
              <button type="submit" className="btn-primary">
                Save
              </button>
            </form>
          )
        })}
      </div>
    </div>
  )
}
