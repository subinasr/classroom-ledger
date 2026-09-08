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
      <h1 className="mb-4 font-display text-lg font-bold uppercase tracking-tight text-ink">
        Grade weights
      </h1>
      {error && <p className="banner-error">{error}</p>}
      <p className="mb-4 text-sm text-ink-soft">
        Weights don&apos;t need to add up to 100 — the final grade is normalized
        against whatever weight is actually set.
      </p>
      <form action={saveWeights} className="card flex flex-col divide-y divide-line">
        {(['assignments', 'attendance', 'participation'] as const).map((category) => (
          <label key={category} className="flex items-center justify-between px-4 py-3">
            <span className="capitalize text-ink">{category}</span>
            <input
              type="number"
              name={`weight-${category}`}
              defaultValue={weightByCategory.get(category) ?? 0}
              min={0}
              max={100}
              className="field w-20 font-mono"
            />
          </label>
        ))}
        <div className="px-4 py-3">
          <button type="submit" className="btn-primary">
            Save weights
          </button>
        </div>
      </form>
    </div>
  )
}
