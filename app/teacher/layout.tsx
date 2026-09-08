import Link from 'next/link'
import { signOut } from '@/lib/actions/auth'
import { Badge, Wordmark } from '@/components/Badge'

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper">
      <header className="bg-ink">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-4">
          <Badge className="h-6 w-6 text-accent" />
          <Wordmark className="text-base text-paper" />
          <span className="rounded-full bg-paper/10 px-2 py-0.5 font-mono text-xs text-paper/70">
            console
          </span>
        </div>
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-6 pb-3">
          <Link href="/teacher" className="nav-link">
            Home
          </Link>
          <Link href="/teacher/students" className="nav-link">
            Roster
          </Link>
          <Link href="/teacher/sessions" className="nav-link">
            Sessions
          </Link>
          <Link href="/teacher/assignments" className="nav-link">
            Assignments
          </Link>
          <Link href="/teacher/attendance" className="nav-link">
            Attendance
          </Link>
          <Link href="/teacher/participation" className="nav-link">
            Participation
          </Link>
          <Link href="/teacher/weights" className="nav-link">
            Grade weights
          </Link>
          <Link href="/teacher/business-ideas" className="nav-link">
            Business ideas
          </Link>
          <Link href="/teacher/materials" className="nav-link">
            Materials
          </Link>
          <a href="/teacher/export" className="nav-link ml-auto">
            Export CSV
          </a>
          <form action={signOut}>
            <button type="submit" className="nav-link">
              Log out
            </button>
          </form>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl p-6">{children}</main>
    </div>
  )
}
