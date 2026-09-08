export interface Student {
  id: string
  name: string
  roll_number: number
  active: boolean
  created_at: string
}

export interface ClassSession {
  id: string
  session_date: string
  notes: string | null
  created_at: string
}

export interface Assignment {
  id: string
  title: string
  created_at: string
}

export interface GradeEntry {
  id: string
  student_id: string
  assignment_id: string
  score: number
  created_at: string
}

export interface AttendanceRecord {
  id: string
  student_id: string
  session_id: string
  status: 'present' | 'absent' | 'late'
  note: string | null
  created_at: string
}

export interface ParticipationEntry {
  id: string
  student_id: string
  session_id: string
  score: number
  created_at: string
}

export interface BusinessIdea {
  id: string
  student_id: string
  title: string
  description: string
  updated_at: string
}

export interface Material {
  id: string
  session_id: string | null
  label: string
  kind: 'file' | 'link'
  url: string
  created_at: string
}

export type GradeCategory = 'assignments' | 'attendance' | 'participation'

export interface GradeWeight {
  category: GradeCategory
  weight_percent: number
}
