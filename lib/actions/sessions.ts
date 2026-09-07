'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function addSession(formData: FormData) {
  const sessionDate = formData.get('session_date') as string
  const notes = (formData.get('notes') as string) || null
  if (!sessionDate) return

  const supabase = await createClient()
  const { error } = await supabase
    .from('class_sessions')
    .insert({ session_date: sessionDate, notes })
  if (error) {
    redirect(`/teacher/sessions?error=${encodeURIComponent(error.message)}`)
  }
  revalidatePath('/teacher/sessions')
  revalidatePath('/')
}
