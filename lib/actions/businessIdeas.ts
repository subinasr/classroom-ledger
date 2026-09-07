'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function saveBusinessIdea(studentId: string, formData: FormData) {
  const title = (formData.get('title') as string) ?? ''
  const description = (formData.get('description') as string) ?? ''

  const supabase = await createClient()
  const { error } = await supabase
    .from('business_ideas')
    .upsert(
      { student_id: studentId, title, description, updated_at: new Date().toISOString() },
      { onConflict: 'student_id' }
    )
  if (error) {
    redirect(`/teacher/business-ideas?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath('/teacher/business-ideas')
  revalidatePath('/')
}
