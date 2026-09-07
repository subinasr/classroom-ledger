'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function addSession(formData: FormData) {
  const sessionDate = formData.get('session_date') as string
  const notes = (formData.get('notes') as string) || null
  if (!sessionDate) return

  const supabase = await createClient()
  await supabase.from('class_sessions').insert({ session_date: sessionDate, notes })
  revalidatePath('/teacher/sessions')
  revalidatePath('/')
}
