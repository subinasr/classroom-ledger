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

export async function saveGradesGrid(formData: FormData) {
  const supabase = await createClient()
  const { data: students } = await supabase.from('students').select('id').eq('active', true)
  const { data: assignments } = await supabase.from('assignments').select('id')

  const rows: { student_id: string; assignment_id: string; score: number }[] = []
  for (const student of students ?? []) {
    for (const assignment of assignments ?? []) {
      const raw = formData.get(`score-${student.id}-${assignment.id}`)
      if (raw === null || raw === '') continue
      rows.push({ student_id: student.id, assignment_id: assignment.id, score: Number(raw) })
    }
  }

  if (rows.length > 0) {
    const { error } = await supabase
      .from('grade_entries')
      .upsert(rows, { onConflict: 'student_id,assignment_id' })
    if (error) {
      redirect(`/teacher/assignments?error=${encodeURIComponent(error.message)}`)
    }
  }

  revalidatePath('/teacher/assignments')
  revalidatePath('/')
}
