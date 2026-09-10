'use server'

import { redirect } from 'next/navigation'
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

  const { error } = await supabase
    .from('attendance_records')
    .upsert(rows, { onConflict: 'student_id,session_id' })
  if (error) {
    redirect(`/teacher/attendance/${sessionId}?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/teacher/attendance/${sessionId}`)
  revalidatePath('/')
}

export async function setAttendanceStatus(
  studentId: string,
  sessionId: string,
  status: 'present' | 'absent' | 'late'
) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('attendance_records')
    .upsert(
      { student_id: studentId, session_id: sessionId, status },
      { onConflict: 'student_id,session_id' }
    )
  if (error) {
    redirect(`/teacher/attendance?error=${encodeURIComponent(error.message)}`)
  }
  revalidatePath('/teacher/attendance')
  revalidatePath(`/teacher/attendance/${sessionId}`)
  revalidatePath('/')
}
