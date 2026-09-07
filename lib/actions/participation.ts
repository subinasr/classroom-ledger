'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function saveParticipation(sessionId: string, formData: FormData) {
  const supabase = await createClient()
  const { data: students } = await supabase.from('students').select('id').eq('active', true)

  const rows = (students ?? [])
    .map((student) => {
      const raw = formData.get(`score-${student.id}`)
      if (raw === null || raw === '') return null
      return {
        student_id: student.id,
        session_id: sessionId,
        score: Number(raw),
      }
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)

  if (rows.length > 0) {
    const { error } = await supabase
      .from('participation_entries')
      .upsert(rows, { onConflict: 'student_id,session_id' })
    if (error) {
      redirect(`/teacher/participation/${sessionId}?error=${encodeURIComponent(error.message)}`)
    }
  }

  revalidatePath(`/teacher/participation/${sessionId}`)
  revalidatePath('/')
}
