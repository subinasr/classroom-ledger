'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function addAssignment(formData: FormData) {
  const title = (formData.get('title') as string).trim()
  if (!title) return

  const supabase = await createClient()
  const { error } = await supabase.from('assignments').insert({ title })
  if (error) {
    redirect(`/teacher/assignments?error=${encodeURIComponent(error.message)}`)
  }
  revalidatePath('/teacher/assignments')
}

export async function updateAssignment(assignmentId: string, formData: FormData) {
  const title = (formData.get('title') as string).trim()
  if (!title) redirect('/teacher/assignments?error=Title+is+required')

  const supabase = await createClient()
  const { error } = await supabase.from('assignments').update({ title }).eq('id', assignmentId)
  if (error) {
    redirect(`/teacher/assignments?error=${encodeURIComponent(error.message)}`)
  }
  revalidatePath('/teacher/assignments')
  revalidatePath(`/teacher/assignments/${assignmentId}`)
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
    const { error } = await supabase
      .from('grade_entries')
      .upsert(rows, { onConflict: 'student_id,assignment_id' })
    if (error) {
      redirect(
        `/teacher/assignments/${assignmentId}?error=${encodeURIComponent(error.message)}`
      )
    }
  }

  revalidatePath(`/teacher/assignments/${assignmentId}`)
  revalidatePath('/')
}
