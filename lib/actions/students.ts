'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function addStudent(formData: FormData) {
  const name = (formData.get('name') as string).trim()
  if (!name) return

  const supabase = await createClient()
  const { error } = await supabase.from('students').insert({ name })
  if (error) {
    redirect(`/teacher/students?error=${encodeURIComponent(error.message)}`)
  }
  revalidatePath('/teacher/students')
  revalidatePath('/')
}

export async function removeStudent(studentId: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('students').update({ active: false }).eq('id', studentId)
  if (error) {
    redirect(`/teacher/students?error=${encodeURIComponent(error.message)}`)
  }
  revalidatePath('/teacher/students')
  revalidatePath('/')
}
