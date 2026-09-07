import Link from 'next/link'
import { signOut } from '@/lib/actions/auth'

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="flex flex-wrap items-center gap-4 border-b bg-white px-6 py-3 text-sm">
        <Link href="/teacher">Home</Link>
        <Link href="/teacher/students">Roster</Link>
        <Link href="/teacher/sessions">Sessions</Link>
        <Link href="/teacher/assignments">Assignments</Link>
        <Link href="/teacher/attendance">Attendance</Link>
        <Link href="/teacher/participation">Participation</Link>
        <Link href="/teacher/weights">Grade weights</Link>
        <Link href="/teacher/business-ideas">Business ideas</Link>
        <Link href="/teacher/materials">Materials</Link>
        <a href="/teacher/export" className="ml-auto">
          Export CSV
        </a>
        <form action={signOut}>
          <button type="submit" className="text-slate-500">
            Log out
          </button>
        </form>
      </nav>
      <main className="p-6">{children}</main>
    </div>
  )
}
