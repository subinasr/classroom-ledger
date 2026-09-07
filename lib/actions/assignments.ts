'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function addAssignment(formData: FormData) {
  const title = (formData.get('title') as string).trim()
  if (!title) return

  const supabase = await createClient()
  await supabase.from('assignments').insert({ title })
  revalidatePath('/teacher/assignments')
}

export async function saveGrades(assignmentId: string, formData: FormData) {
  const supabase = await createClient()
  const { data: students } = await supabase.from('students').select('id').eq('active', true)

  const rows = (students ?? [])
    .map((student) => {
      const raw = formData.get(`score-${student.id}`)
      if (raw === null || raw === '') return null
      return {
        student_id: student.id,
        assignment_id: assignmentId,
        score: Number(raw),
      }
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)

  if (rows.length > 0) {
    await supabase.from('grade_entries').upsert(rows, { onConflict: 'student_id,assignment_id' })
  }

  revalidatePath(`/teacher/assignments/${assignmentId}`)
  revalidatePath('/')
}
