'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

const MAX_FILE_BYTES = 20 * 1024 * 1024
const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg']

export async function addMaterial(formData: FormData) {
  const sessionId = (formData.get('session_id') as string) || null
  const label = (formData.get('label') as string).trim()
  const link = (formData.get('link') as string).trim()
  const file = formData.get('file') as File | null

  if (!label) {
    redirect('/teacher/materials?error=Label+is+required')
  }

  const supabase = await createClient()

  let url = link
  let kind: 'file' | 'link' = 'link'

  if (file && file.size > 0) {
    if (file.size > MAX_FILE_BYTES) {
      redirect('/teacher/materials?error=File+is+too+large+(20MB+max)')
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      redirect('/teacher/materials?error=Only+PDF,+PNG,+or+JPEG+files+are+allowed')
    }

    const path = `${Date.now()}-${file.name}`
    const { error: uploadError } = await supabase.storage.from('materials').upload(path, file)
    if (uploadError) {
      redirect(`/teacher/materials?error=${encodeURIComponent(uploadError.message)}`)
    }

    const { data: publicUrl } = supabase.storage.from('materials').getPublicUrl(path)
    url = publicUrl.publicUrl
    kind = 'file'
  }

  if (!url) {
    redirect('/teacher/materials?error=Provide+a+file+or+a+link')
  }

  const { error } = await supabase
    .from('materials')
    .insert({ session_id: sessionId, label, kind, url })
  if (error) {
    redirect(`/teacher/materials?error=${encodeURIComponent(error.message)}`)
  }
  revalidatePath('/teacher/materials')
  revalidatePath('/')
}

export async function updateMaterial(materialId: string, formData: FormData) {
  const sessionId = (formData.get('session_id') as string) || null
  const label = (formData.get('label') as string).trim()
  if (!label) redirect('/teacher/materials?error=Label+is+required')

  const supabase = await createClient()
  const { error } = await supabase
    .from('materials')
    .update({ session_id: sessionId, label })
    .eq('id', materialId)
  if (error) {
    redirect(`/teacher/materials?error=${encodeURIComponent(error.message)}`)
  }
  revalidatePath('/teacher/materials')
  revalidatePath('/')
}
