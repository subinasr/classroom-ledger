'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function saveParticipationGrid(formData: FormData) {
  const supabase = await createClient()
  const { data: students } = await supabase.from('students').select('id').eq('active', true)
  const { data: sessions } = await supabase.from('class_sessions').select('id')

  const rows: { student_id: string; session_id: string; score: number }[] = []
  for (const student of students ?? []) {
    for (const session of sessions ?? []) {
      const raw = formData.get(`score-${student.id}-${session.id}`)
      if (raw === null || raw === '') continue
      rows.push({ student_id: student.id, session_id: session.id, score: Number(raw) })
    }
  }

  if (rows.length > 0) {
    const { error } = await supabase
      .from('participation_entries')
      .upsert(rows, { onConflict: 'student_id,session_id' })
    if (error) {
      redirect(`/teacher/participation?error=${encodeURIComponent(error.message)}`)
    }
  }

  revalidatePath('/teacher/participation')
  revalidatePath('/')
}
