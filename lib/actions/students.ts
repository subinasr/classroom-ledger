'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function addStudent(formData: FormData) {
  const name = (formData.get('name') as string).trim()
  if (!name) return

  const supabase = await createClient()
  await supabase.from('students').insert({ name })
  revalidatePath('/teacher/students')
  revalidatePath('/')
}

export async function removeStudent(studentId: string) {
  const supabase = await createClient()
  await supabase.from('students').update({ active: false }).eq('id', studentId)
  revalidatePath('/teacher/students')
  revalidatePath('/')
}
