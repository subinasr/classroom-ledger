'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { GradeCategory } from '@/lib/types'

const CATEGORIES: GradeCategory[] = ['assignments', 'attendance', 'participation']

export async function saveWeights(formData: FormData) {
  const supabase = await createClient()

  const rows = CATEGORIES.map((category) => ({
    category,
    weight_percent: Number(formData.get(`weight-${category}`) ?? 0),
  }))

  await supabase.from('grade_weights').upsert(rows, { onConflict: 'category' })

  revalidatePath('/teacher/weights')
  revalidatePath('/')
}
