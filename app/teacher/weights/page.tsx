import { createClient } from '@/lib/supabase/server'
import { saveWeights } from '@/lib/actions/weights'
import type { GradeWeight } from '@/lib/types'

export default async function WeightsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const supabase = await createClient()
  const { data: weights } = await supabase.from('grade_weights').select('*')

  const weightByCategory = new Map(
    ((weights as GradeWeight[] | null) ?? []).map((weight) => [weight.category, weight.weight_percent])
  )

  return (
    <div className="max-w-sm">
      <h1 className="mb-4 text-lg font-semibold">Grade weights</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <p className="mb-4 text-sm text-slate-500">
        Weights don&apos;t need to add up to 100 — the final grade is normalized
        against whatever weight is actually set.
      </p>
      <form action={saveWeights} className="flex flex-col gap-3">
        {(['assignments', 'attendance', 'participation'] as const).map((category) => (
          <label key={category} className="flex items-center justify-between">
            <span className="capitalize">{category}</span>
            <input
              type="number"
              name={`weight-${category}`}
              defaultValue={weightByCategory.get(category) ?? 0}
              min={0}
              max={100}
              className="w-20 rounded border px-2 py-1"
            />
          </label>
        ))}
        <button type="submit" className="mt-2 rounded bg-slate-900 px-3 py-2 text-white">
          Save weights
        </button>
      </form>
    </div>
  )
}
