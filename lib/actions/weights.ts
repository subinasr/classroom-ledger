'use server'

import { redirect } from 'next/navigation'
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

  const { error } = await supabase.from('grade_weights').upsert(rows, { onConflict: 'category' })
  if (error) {
    redirect(`/teacher/weights?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath('/teacher/weights')
  revalidatePath('/')
}
