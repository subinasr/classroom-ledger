'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function addStudent(formData: FormData) {
  const name = (formData.get('name') as string).trim()
  if (!name) return

  const rollNumberRaw = formData.get('roll_number') as string
  const rollNumber = Number(rollNumberRaw)
  if (!rollNumberRaw || !Number.isInteger(rollNumber)) {
    redirect('/teacher/students?error=Roll+number+is+required+and+must+be+a+whole+number')
  }

  const supabase = await createClient()
  const { error } = await supabase.from('students').insert({ name, roll_number: rollNumber })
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
