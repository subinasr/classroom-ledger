'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function saveAttendance(sessionId: string, formData: FormData) {
  const supabase = await createClient()
  const { data: students } = await supabase.from('students').select('id').eq('active', true)

  const rows = (students ?? []).map((student) => ({
    student_id: student.id,
    session_id: sessionId,
    status: (formData.get(`status-${student.id}`) as string) || 'absent',
    note: (formData.get(`note-${student.id}`) as string) || null,
  }))

  await supabase.from('attendance_records').upsert(rows, { onConflict: 'student_id,session_id' })

  revalidatePath(`/teacher/attendance/${sessionId}`)
  revalidatePath('/')
}
