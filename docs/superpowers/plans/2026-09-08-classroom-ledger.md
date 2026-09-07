# Classroom Ledger Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single-teacher gradebook and public class dashboard for one class of under 30 students.

**Architecture:** A single Next.js (App Router) app deployed on Vercel, backed by Supabase for Postgres, Auth (teacher login only), and Storage (uploaded materials). Public pages read data server-side with no session required; teacher pages sit behind a Supabase Auth session check enforced by middleware and Row-Level Security.

**Tech Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS, Supabase (`@supabase/supabase-js`, `@supabase/ssr`), Vitest for unit tests.

**Spec:** `docs/superpowers/specs/2026-09-08-classroom-ledger-design.md`

## Global Constraints

- Exactly one teacher account. "Authenticated" and "is the teacher" are the same condition — no role table.
- Public dashboard requires no login and is not gated in any way (accepted risk, spec §2).
- Grade-weight fields are never validated to sum to 100% — the calculation normalizes against whatever weight is actually set (spec §7).
- No student submission flow — assignments are tracking/grading only (spec §2, §9).
- Cancelled sessions are never modeled — a skipped class is simply not created (spec §5).
- Automated tests are limited to `computeFinalGrade`; everything else is verified by manual browser testing (spec §8).
- Materials may be an uploaded file (Supabase Storage) or an external link (e.g. Google Drive) — both must be supported (spec §4).

---

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.mjs`
- Create: `postcss.config.mjs`
- Create: `tailwind.config.ts`
- Create: `app/globals.css`
- Create: `app/layout.tsx`
- Create: `app/page.tsx`
- Create: `.gitignore`

**Interfaces:**
- Consumes: nothing (first task)
- Produces: a runnable Next.js dev server; `app/page.tsx` is replaced wholesale in Task 14

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "classroom-ledger",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run"
  },
  "dependencies": {
    "@supabase/ssr": "^0.5.2",
    "@supabase/supabase-js": "^2.45.4",
    "next": "^15.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.47",
    "tailwindcss": "^3.4.13",
    "typescript": "^5.6.3",
    "vitest": "^2.1.2"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create `next.config.mjs`, `postcss.config.mjs`, `tailwind.config.ts`**

`next.config.mjs`:
```js
/** @type {import('next').NextConfig} */
const nextConfig = {}

export default nextConfig
```

`postcss.config.mjs`:
```js
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
```

`tailwind.config.ts`:
```ts
import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
}

export default config
```

- [ ] **Step 4: Create `app/globals.css`, `app/layout.tsx`, `app/page.tsx`**

`app/globals.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

`app/layout.tsx`:
```tsx
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Classroom Ledger',
  description: 'Class dashboard and gradebook',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
```

`app/page.tsx` (placeholder — replaced in Task 14):
```tsx
export default function Home() {
  return <main className="p-6">Classroom Ledger — coming soon.</main>
}
```

- [ ] **Step 5: Create `.gitignore`**

```
node_modules
.next
.env.local
```

- [ ] **Step 6: Install dependencies and verify the dev server**

Run: `npm install && npm run dev`
Expected: server starts on `http://localhost:3000`; visiting it in a browser shows "Classroom Ledger — coming soon."

- [ ] **Step 7: Commit**

```bash
git add package.json tsconfig.json next.config.mjs postcss.config.mjs tailwind.config.ts app .gitignore package-lock.json
git commit -m "chore: scaffold Next.js project"
```

---

## Task 2: Supabase Schema, Client Helpers, and Types

**Files:**
- Create: `supabase/migrations/0001_init_schema.sql`
- Create: `lib/types.ts`
- Create: `lib/supabase/client.ts`
- Create: `lib/supabase/server.ts`
- Create: `.env.local.example`

**Interfaces:**
- Consumes: nothing new
- Produces: `createClient()` (browser, from `lib/supabase/client.ts`), `createClient()` (server/async, from `lib/supabase/server.ts`), and every row type in `lib/types.ts` (`Student`, `ClassSession`, `Assignment`, `GradeEntry`, `AttendanceRecord`, `ParticipationEntry`, `BusinessIdea`, `Material`, `GradeCategory`, `GradeWeight`) — used by every task from here on

- [ ] **Step 1: Write the schema migration**

`supabase/migrations/0001_init_schema.sql`:
```sql
create extension if not exists pgcrypto;

create table students (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table class_sessions (
  id uuid primary key default gen_random_uuid(),
  session_date date not null,
  notes text,
  created_at timestamptz not null default now()
);

create table assignments (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  created_at timestamptz not null default now()
);

create table grade_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  assignment_id uuid not null references assignments(id) on delete cascade,
  score numeric not null,
  created_at timestamptz not null default now(),
  unique (student_id, assignment_id)
);

create table attendance_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  session_id uuid not null references class_sessions(id) on delete cascade,
  status text not null check (status in ('present', 'absent', 'late')),
  note text,
  created_at timestamptz not null default now(),
  unique (student_id, session_id)
);

create table participation_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  session_id uuid not null references class_sessions(id) on delete cascade,
  score numeric not null,
  created_at timestamptz not null default now(),
  unique (student_id, session_id)
);

create table business_ideas (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references students(id) on delete cascade,
  title text not null default '',
  description text not null default '',
  updated_at timestamptz not null default now()
);

create table materials (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references class_sessions(id) on delete set null,
  label text not null,
  kind text not null check (kind in ('file', 'link')),
  url text not null,
  created_at timestamptz not null default now()
);

create table grade_weights (
  category text primary key check (category in ('assignments', 'attendance', 'participation')),
  weight_percent numeric not null
);

insert into grade_weights (category, weight_percent) values
  ('assignments', 60),
  ('attendance', 20),
  ('participation', 20);

-- Row-Level Security: public read-only, authenticated (the teacher) full access.
alter table students enable row level security;
alter table class_sessions enable row level security;
alter table assignments enable row level security;
alter table grade_entries enable row level security;
alter table attendance_records enable row level security;
alter table participation_entries enable row level security;
alter table business_ideas enable row level security;
alter table materials enable row level security;
alter table grade_weights enable row level security;

create policy "public read" on students for select using (true);
create policy "teacher write" on students for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on class_sessions for select using (true);
create policy "teacher write" on class_sessions for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on assignments for select using (true);
create policy "teacher write" on assignments for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on grade_entries for select using (true);
create policy "teacher write" on grade_entries for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on attendance_records for select using (true);
create policy "teacher write" on attendance_records for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on participation_entries for select using (true);
create policy "teacher write" on participation_entries for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on business_ideas for select using (true);
create policy "teacher write" on business_ideas for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on materials for select using (true);
create policy "teacher write" on materials for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on grade_weights for select using (true);
create policy "teacher write" on grade_weights for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Storage bucket for uploaded materials.
insert into storage.buckets (id, name, public) values ('materials', 'materials', true);

create policy "public read materials bucket" on storage.objects for select using (bucket_id = 'materials');
create policy "teacher write materials bucket" on storage.objects for all
  using (bucket_id = 'materials' and auth.role() = 'authenticated')
  with check (bucket_id = 'materials' and auth.role() = 'authenticated');
```

- [ ] **Step 2: Write shared TypeScript types**

`lib/types.ts`:
```ts
export interface Student {
  id: string
  name: string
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
```

- [ ] **Step 3: Write the Supabase client helpers**

`lib/supabase/client.ts`:
```ts
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
```

`lib/supabase/server.ts`:
```ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Called from a Server Component render; middleware refreshes the
            // session on the next request instead.
          }
        },
      },
    }
  )
}
```

- [ ] **Step 4: Write `.env.local.example`**

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

- [ ] **Step 5: Apply the migration and verify**

Run: create a Supabase project at supabase.com, open the SQL editor, paste the
contents of `supabase/migrations/0001_init_schema.sql`, and run it.
Expected: all 9 tables appear in the Table Editor, `grade_weights` has 3 seeded
rows, and a `materials` bucket exists under Storage.

Copy the project's URL and anon key into a local `.env.local` (not committed)
using `.env.local.example` as the template.

- [ ] **Step 6: Commit**

```bash
git add supabase lib/types.ts lib/supabase .env.local.example
git commit -m "feat: add database schema, RLS policies, and Supabase client helpers"
```

---

## Task 3: Weighted Grade Calculation (TDD)

**Files:**
- Create: `lib/grading.ts`
- Create: `lib/grading.test.ts`
- Create: `vitest.config.ts`

**Interfaces:**
- Consumes: `GradeCategory`, `GradeWeight` from `lib/types.ts`
- Produces: `computeFinalGrade(scores: CategoryScores, weights: GradeWeight[]): number` and the `CategoryScores` interface — used by the public dashboard (Task 14) and the CSV export (Task 13)

- [ ] **Step 1: Add Vitest config**

`vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
  },
})
```

- [ ] **Step 2: Write the failing tests**

`lib/grading.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { computeFinalGrade } from './grading'
import type { GradeWeight } from './types'

const weights: GradeWeight[] = [
  { category: 'assignments', weight_percent: 60 },
  { category: 'attendance', weight_percent: 20 },
  { category: 'participation', weight_percent: 20 },
]

describe('computeFinalGrade', () => {
  it('combines category averages using the given weights', () => {
    const result = computeFinalGrade(
      {
        assignments: [80, 90],
        attendanceStatuses: ['present', 'present', 'absent'],
        participationScores: [100],
      },
      weights
    )

    // assignments avg = 85, attendance = 66.67 (2/3 present), participation = 100
    // (85*60 + 66.67*20 + 100*20) / 100 = 84.33...
    expect(result).toBeCloseTo(84.33, 1)
  })

  it('treats a category with no entries as a zero average, not a missing category', () => {
    const result = computeFinalGrade(
      {
        assignments: [],
        attendanceStatuses: ['present'],
        participationScores: [100],
      },
      weights
    )

    // assignments avg = 0, attendance = 100, participation = 100
    // (0*60 + 100*20 + 100*20) / 100 = 40
    expect(result).toBeCloseTo(40, 1)
  })

  it('counts a late attendance status as half credit', () => {
    const result = computeFinalGrade(
      {
        assignments: [],
        attendanceStatuses: ['late', 'late'],
        participationScores: [],
      },
      [{ category: 'attendance', weight_percent: 100 }]
    )

    expect(result).toBeCloseTo(50, 1)
  })

  it('normalizes against whatever weight is actually set, even if it does not sum to 100', () => {
    const result = computeFinalGrade(
      {
        assignments: [],
        attendanceStatuses: ['present'],
        participationScores: [],
      },
      [{ category: 'attendance', weight_percent: 10 }]
    )

    // Only one category carries any weight, so it should fully determine the grade.
    expect(result).toBeCloseTo(100, 1)
  })

  it('returns 0 when no category carries any weight', () => {
    const result = computeFinalGrade(
      {
        assignments: [80],
        attendanceStatuses: ['present'],
        participationScores: [90],
      },
      [
        { category: 'assignments', weight_percent: 0 },
        { category: 'attendance', weight_percent: 0 },
        { category: 'participation', weight_percent: 0 },
      ]
    )

    expect(result).toBe(0)
  })
})
```

- [ ] **Step 3: Run the tests and verify they fail**

Run: `npm test`
Expected: FAIL — `Cannot find module './grading'` (the module doesn't exist yet).

- [ ] **Step 4: Implement `computeFinalGrade`**

`lib/grading.ts`:
```ts
import type { GradeCategory, GradeWeight } from './types'

export interface CategoryScores {
  assignments: number[]
  attendanceStatuses: Array<'present' | 'absent' | 'late'>
  participationScores: number[]
}

function average(numbers: number[]): number {
  if (numbers.length === 0) return 0
  return numbers.reduce((sum, n) => sum + n, 0) / numbers.length
}

function attendancePercent(statuses: CategoryScores['attendanceStatuses']): number {
  if (statuses.length === 0) return 0
  const points = statuses.reduce((sum, status) => {
    if (status === 'present') return sum + 1
    if (status === 'late') return sum + 0.5
    return sum
  }, 0)
  return (points / statuses.length) * 100
}

export function computeFinalGrade(scores: CategoryScores, weights: GradeWeight[]): number {
  const weightByCategory = new Map(weights.map((w) => [w.category, w.weight_percent]))

  const categoryAverages: Record<GradeCategory, number> = {
    assignments: average(scores.assignments),
    attendance: attendancePercent(scores.attendanceStatuses),
    participation: average(scores.participationScores),
  }

  const categories = Object.keys(categoryAverages) as GradeCategory[]

  // Weights are never validated to sum to 100 (accepted product decision), so
  // normalize against whatever total weight is actually configured instead of
  // assuming it adds up — otherwise a misconfigured weight set silently
  // produces a misleadingly low or high grade.
  const totalWeight = categories.reduce(
    (sum, category) => sum + (weightByCategory.get(category) ?? 0),
    0
  )

  if (totalWeight === 0) return 0

  const weightedSum = categories.reduce(
    (sum, category) => sum + categoryAverages[category] * (weightByCategory.get(category) ?? 0),
    0
  )

  return weightedSum / totalWeight
}
```

- [ ] **Step 5: Run the tests and verify they pass**

Run: `npm test`
Expected: PASS — all 5 tests in `lib/grading.test.ts` green.

- [ ] **Step 6: Commit**

```bash
git add lib/grading.ts lib/grading.test.ts vitest.config.ts package.json
git commit -m "feat: add weighted final grade calculation with tests"
```

---

## Task 4: Teacher Auth (Middleware, Login, Console Shell)

**Files:**
- Create: `middleware.ts`
- Create: `lib/actions/auth.ts`
- Create: `app/teacher/login/page.tsx`
- Create: `app/teacher/layout.tsx`
- Create: `app/teacher/page.tsx`

**Interfaces:**
- Consumes: `createClient()` from `lib/supabase/server.ts`
- Produces: `signIn(formData)`, `signOut()` Server Actions — used by the login page and every teacher-console layout going forward

- [ ] **Step 1: Write the session-refresh + route-guard middleware**

`middleware.ts`:
```ts
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const isTeacherRoute = request.nextUrl.pathname.startsWith('/teacher')
  const isLoginRoute = request.nextUrl.pathname === '/teacher/login'

  if (isTeacherRoute && !isLoginRoute && !user) {
    const url = request.nextUrl.clone()
    url.pathname = '/teacher/login'
    return NextResponse.redirect(url)
  }

  return response
}

export const config = {
  matcher: ['/teacher/:path*'],
}
```

- [ ] **Step 2: Write the auth Server Actions**

`lib/actions/auth.ts`:
```ts
'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function signIn(formData: FormData) {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    redirect(`/teacher/login?error=${encodeURIComponent(error.message)}`)
  }

  redirect('/teacher')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/teacher/login')
}
```

- [ ] **Step 3: Write the login page**

`app/teacher/login/page.tsx`:
```tsx
import { signIn } from '@/lib/actions/auth'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams

  return (
    <main className="mx-auto max-w-sm p-8">
      <h1 className="mb-6 text-xl font-semibold">Teacher login</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <form action={signIn} className="flex flex-col gap-4">
        <input
          name="email"
          type="email"
          placeholder="Email"
          required
          className="rounded border px-3 py-2"
        />
        <input
          name="password"
          type="password"
          placeholder="Password"
          required
          className="rounded border px-3 py-2"
        />
        <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
          Log in
        </button>
      </form>
    </main>
  )
}
```

- [ ] **Step 4: Write the console layout and landing page**

`app/teacher/layout.tsx`:
```tsx
import Link from 'next/link'
import { signOut } from '@/lib/actions/auth'

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="flex flex-wrap items-center gap-4 border-b bg-white px-6 py-3 text-sm">
        <Link href="/teacher">Home</Link>
        <Link href="/teacher/students">Roster</Link>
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
```

`app/teacher/page.tsx`:
```tsx
export default function TeacherHome() {
  return (
    <div>
      <h1 className="text-lg font-semibold">Welcome back</h1>
      <p className="text-slate-500">Use the nav above to manage the class.</p>
    </div>
  )
}
```

- [ ] **Step 5: Manually verify the auth flow**

Run: create a teacher user in the Supabase dashboard (Authentication → Add
user, with an email + password), then `npm run dev`.

Expected: visiting `/teacher/students` while logged out redirects to
`/teacher/login`; submitting bad credentials shows an error; submitting the
real credentials lands on `/teacher` and shows the console nav; clicking
"Log out" redirects back to `/teacher/login`.

- [ ] **Step 6: Commit**

```bash
git add middleware.ts lib/actions/auth.ts app/teacher
git commit -m "feat: add teacher authentication and console shell"
```

---

## Task 5: Roster Management

**Files:**
- Create: `lib/actions/students.ts`
- Create: `app/teacher/students/page.tsx`
- Modify: `app/teacher/layout.tsx` (nav link already present from Task 4)

**Interfaces:**
- Consumes: `Student` from `lib/types.ts`, `createClient()` from `lib/supabase/server.ts`
- Produces: `addStudent(formData)`, `removeStudent(studentId)` Server Actions

- [ ] **Step 1: Write the roster Server Actions**

`lib/actions/students.ts`:
```ts
'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function addStudent(formData: FormData) {
  const name = (formData.get('name') as string).trim()
  if (!name) return

  const supabase = await createClient()
  await supabase.from('students').insert({ name })
  revalidatePath('/teacher/students')
  revalidatePath('/')
}

export async function removeStudent(studentId: string) {
  const supabase = await createClient()
  await supabase.from('students').update({ active: false }).eq('id', studentId)
  revalidatePath('/teacher/students')
  revalidatePath('/')
}
```

- [ ] **Step 2: Write the roster page**

`app/teacher/students/page.tsx`:
```tsx
import { createClient } from '@/lib/supabase/server'
import { addStudent, removeStudent } from '@/lib/actions/students'
import type { Student } from '@/lib/types'

export default async function StudentsPage() {
  const supabase = await createClient()
  const { data: students } = await supabase
    .from('students')
    .select('*')
    .eq('active', true)
    .order('name')

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">Roster</h1>
      <form action={addStudent} className="mb-6 flex gap-2">
        <input
          name="name"
          placeholder="Student name"
          required
          className="flex-1 rounded border px-3 py-2"
        />
        <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
          Add
        </button>
      </form>
      <ul className="divide-y rounded border bg-white">
        {(students as Student[] | null)?.map((student) => (
          <li key={student.id} className="flex items-center justify-between px-4 py-2">
            <span>{student.name}</span>
            <form action={removeStudent.bind(null, student.id)}>
              <button type="submit" className="text-sm text-red-600">
                Remove
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  )
}
```

- [ ] **Step 3: Add the nav link**

Modify `app/teacher/layout.tsx` — this link was already added in Task 4's
version of the file, so just confirm it's there: `<Link href="/teacher/students">Roster</Link>`.

- [ ] **Step 4: Manually verify**

Run: `npm run dev`, log in, go to `/teacher/students`.
Expected: adding a name shows it in the list immediately; clicking "Remove"
removes it from the list (it still exists in the `students` table with
`active = false` — confirm via the Supabase Table Editor).

- [ ] **Step 5: Commit**

```bash
git add lib/actions/students.ts app/teacher/students
git commit -m "feat: add roster management"
```

---

## Task 6: Class Sessions

**Files:**
- Create: `lib/actions/sessions.ts`
- Create: `app/teacher/sessions/page.tsx`
- Modify: `app/teacher/layout.tsx`

**Interfaces:**
- Consumes: `ClassSession` from `lib/types.ts`
- Produces: `addSession(formData)` Server Action; sessions are referenced by id in Tasks 8, 9, 12, and by nearest-future date in Task 14

- [ ] **Step 1: Write the session Server Action**

`lib/actions/sessions.ts`:
```ts
'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function addSession(formData: FormData) {
  const sessionDate = formData.get('session_date') as string
  const notes = (formData.get('notes') as string) || null
  if (!sessionDate) return

  const supabase = await createClient()
  await supabase.from('class_sessions').insert({ session_date: sessionDate, notes })
  revalidatePath('/teacher/sessions')
  revalidatePath('/')
}
```

- [ ] **Step 2: Write the sessions page**

`app/teacher/sessions/page.tsx`:
```tsx
import { createClient } from '@/lib/supabase/server'
import { addSession } from '@/lib/actions/sessions'
import type { ClassSession } from '@/lib/types'

export default async function SessionsPage() {
  const supabase = await createClient()
  const { data: sessions } = await supabase
    .from('class_sessions')
    .select('*')
    .order('session_date', { ascending: false })

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">Class sessions</h1>
      <form action={addSession} className="mb-6 flex flex-col gap-2">
        <input name="session_date" type="date" required className="rounded border px-3 py-2" />
        <input name="notes" placeholder="Notes (optional)" className="rounded border px-3 py-2" />
        <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
          Add session
        </button>
      </form>
      <ul className="divide-y rounded border bg-white">
        {(sessions as ClassSession[] | null)?.map((session) => (
          <li key={session.id} className="px-4 py-2">
            {session.session_date}
            {session.notes ? ` — ${session.notes}` : ''}
          </li>
        ))}
      </ul>
    </div>
  )
}
```

- [ ] **Step 3: Add the nav link**

Modify `app/teacher/layout.tsx`, adding after the Roster link:

```tsx
<Link href="/teacher/sessions">Sessions</Link>
```

- [ ] **Step 4: Manually verify**

Run: `npm run dev`, log in, go to `/teacher/sessions`, add a session dated
today and one dated a week from today.
Expected: both appear in the list, most recent first.

- [ ] **Step 5: Commit**

```bash
git add lib/actions/sessions.ts app/teacher/sessions app/teacher/layout.tsx
git commit -m "feat: add class session management"
```

---

## Task 7: Assignments and Grade Entry

**Files:**
- Create: `lib/actions/assignments.ts`
- Create: `app/teacher/assignments/page.tsx`
- Create: `app/teacher/assignments/[id]/page.tsx`
- Modify: `app/teacher/layout.tsx`

**Interfaces:**
- Consumes: `Assignment`, `GradeEntry`, `Student` from `lib/types.ts`
- Produces: `addAssignment(formData)`, `saveGrades(assignmentId, formData)` Server Actions; `grade_entries` rows consumed by Task 13 and Task 14

- [ ] **Step 1: Write the assignment/grade Server Actions**

`lib/actions/assignments.ts`:
```ts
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
```

- [ ] **Step 2: Write the assignments index page**

`app/teacher/assignments/page.tsx`:
```tsx
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { addAssignment } from '@/lib/actions/assignments'
import type { Assignment } from '@/lib/types'

export default async function AssignmentsPage() {
  const supabase = await createClient()
  const { data: assignments } = await supabase
    .from('assignments')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">Assignments</h1>
      <form action={addAssignment} className="mb-6 flex gap-2">
        <input
          name="title"
          placeholder="Assignment title"
          required
          className="flex-1 rounded border px-3 py-2"
        />
        <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
          Add
        </button>
      </form>
      <ul className="divide-y rounded border bg-white">
        {(assignments as Assignment[] | null)?.map((assignment) => (
          <li key={assignment.id} className="px-4 py-2">
            <Link href={`/teacher/assignments/${assignment.id}`} className="underline">
              {assignment.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
```

- [ ] **Step 3: Write the per-assignment grade entry page**

`app/teacher/assignments/[id]/page.tsx`:
```tsx
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { saveGrades } from '@/lib/actions/assignments'
import type { Assignment, GradeEntry, Student } from '@/lib/types'

export default async function AssignmentGradesPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: assignment } = await supabase.from('assignments').select('*').eq('id', id).single()
  if (!assignment) notFound()

  const { data: students } = await supabase
    .from('students')
    .select('*')
    .eq('active', true)
    .order('name')

  const { data: entries } = await supabase.from('grade_entries').select('*').eq('assignment_id', id)

  const scoreByStudent = new Map(
    ((entries as GradeEntry[] | null) ?? []).map((entry) => [entry.student_id, entry.score])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">{(assignment as Assignment).title} — scores</h1>
      <form action={saveGrades.bind(null, id)} className="flex flex-col gap-2">
        {(students as Student[] | null)?.map((student) => (
          <label key={student.id} className="flex items-center justify-between gap-4">
            <span>{student.name}</span>
            <input
              type="number"
              name={`score-${student.id}`}
              min={0}
              max={100}
              step="0.1"
              defaultValue={scoreByStudent.get(student.id) ?? ''}
              className="w-24 rounded border px-2 py-1"
            />
          </label>
        ))}
        <button type="submit" className="mt-4 rounded bg-slate-900 px-3 py-2 text-white">
          Save grades
        </button>
      </form>
    </div>
  )
}
```

- [ ] **Step 4: Add the nav link**

Modify `app/teacher/layout.tsx`, adding after Sessions:

```tsx
<Link href="/teacher/assignments">Assignments</Link>
```

- [ ] **Step 5: Manually verify**

Run: `npm run dev`, log in, go to `/teacher/assignments`, create an
assignment, click into it, enter scores for two students, save, reload.
Expected: the saved scores repopulate the inputs (`defaultValue` pulled from
`grade_entries`).

- [ ] **Step 6: Commit**

```bash
git add lib/actions/assignments.ts app/teacher/assignments app/teacher/layout.tsx
git commit -m "feat: add assignments and grade entry"
```

---

## Task 8: Attendance Entry

**Files:**
- Create: `lib/actions/attendance.ts`
- Create: `app/teacher/attendance/page.tsx`
- Create: `app/teacher/attendance/[id]/page.tsx`
- Modify: `app/teacher/layout.tsx`

**Interfaces:**
- Consumes: `ClassSession`, `AttendanceRecord`, `Student` from `lib/types.ts`
- Produces: `saveAttendance(sessionId, formData)` Server Action; `attendance_records` rows consumed by Task 13 and Task 14

- [ ] **Step 1: Write the attendance Server Action**

`lib/actions/attendance.ts`:
```ts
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
```

- [ ] **Step 2: Write the attendance index page**

`app/teacher/attendance/page.tsx`:
```tsx
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import type { ClassSession } from '@/lib/types'

export default async function AttendanceIndexPage() {
  const supabase = await createClient()
  const { data: sessions } = await supabase
    .from('class_sessions')
    .select('*')
    .order('session_date', { ascending: false })

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">Attendance</h1>
      <ul className="divide-y rounded border bg-white">
        {(sessions as ClassSession[] | null)?.map((session) => (
          <li key={session.id} className="px-4 py-2">
            <Link href={`/teacher/attendance/${session.id}`} className="underline">
              {session.session_date}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
```

- [ ] **Step 3: Write the per-session attendance page**

`app/teacher/attendance/[id]/page.tsx`:
```tsx
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { saveAttendance } from '@/lib/actions/attendance'
import type { AttendanceRecord, ClassSession, Student } from '@/lib/types'

export default async function AttendancePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: session } = await supabase.from('class_sessions').select('*').eq('id', id).single()
  if (!session) notFound()

  const { data: students } = await supabase
    .from('students')
    .select('*')
    .eq('active', true)
    .order('name')

  const { data: records } = await supabase.from('attendance_records').select('*').eq('session_id', id)

  const recordByStudent = new Map(
    ((records as AttendanceRecord[] | null) ?? []).map((record) => [record.student_id, record])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">
        Attendance — {(session as ClassSession).session_date}
      </h1>
      <form action={saveAttendance.bind(null, id)} className="flex flex-col gap-3">
        {(students as Student[] | null)?.map((student) => {
          const existing = recordByStudent.get(student.id)
          return (
            <div key={student.id} className="flex items-center gap-3">
              <span className="w-32">{student.name}</span>
              <select
                name={`status-${student.id}`}
                defaultValue={existing?.status ?? 'present'}
                className="rounded border px-2 py-1"
              >
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="late">Late</option>
              </select>
              <input
                name={`note-${student.id}`}
                placeholder="Note"
                defaultValue={existing?.note ?? ''}
                className="flex-1 rounded border px-2 py-1"
              />
            </div>
          )
        })}
        <button type="submit" className="mt-4 rounded bg-slate-900 px-3 py-2 text-white">
          Save attendance
        </button>
      </form>
    </div>
  )
}
```

- [ ] **Step 4: Add the nav link**

Modify `app/teacher/layout.tsx`, adding after Assignments:

```tsx
<Link href="/teacher/attendance">Attendance</Link>
```

- [ ] **Step 5: Manually verify**

Run: `npm run dev`, log in, go to `/teacher/attendance`, click a session, set
statuses/notes for each student, save, reload.
Expected: statuses and notes persist across reload.

- [ ] **Step 6: Commit**

```bash
git add lib/actions/attendance.ts app/teacher/attendance app/teacher/layout.tsx
git commit -m "feat: add attendance entry"
```

---

## Task 9: Participation Entry

**Files:**
- Create: `lib/actions/participation.ts`
- Create: `app/teacher/participation/page.tsx`
- Create: `app/teacher/participation/[id]/page.tsx`
- Modify: `app/teacher/layout.tsx`

**Interfaces:**
- Consumes: `ClassSession`, `ParticipationEntry`, `Student` from `lib/types.ts`
- Produces: `saveParticipation(sessionId, formData)` Server Action; `participation_entries` rows consumed by Task 13 and Task 14

- [ ] **Step 1: Write the participation Server Action**

`lib/actions/participation.ts`:
```ts
'use server'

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
    await supabase
      .from('participation_entries')
      .upsert(rows, { onConflict: 'student_id,session_id' })
  }

  revalidatePath(`/teacher/participation/${sessionId}`)
  revalidatePath('/')
}
```

- [ ] **Step 2: Write the participation index page**

`app/teacher/participation/page.tsx`:
```tsx
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import type { ClassSession } from '@/lib/types'

export default async function ParticipationIndexPage() {
  const supabase = await createClient()
  const { data: sessions } = await supabase
    .from('class_sessions')
    .select('*')
    .order('session_date', { ascending: false })

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">Participation</h1>
      <ul className="divide-y rounded border bg-white">
        {(sessions as ClassSession[] | null)?.map((session) => (
          <li key={session.id} className="px-4 py-2">
            <Link href={`/teacher/participation/${session.id}`} className="underline">
              {session.session_date}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
```

- [ ] **Step 3: Write the per-session participation page**

`app/teacher/participation/[id]/page.tsx`:
```tsx
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { saveParticipation } from '@/lib/actions/participation'
import type { ClassSession, ParticipationEntry, Student } from '@/lib/types'

export default async function ParticipationPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: session } = await supabase.from('class_sessions').select('*').eq('id', id).single()
  if (!session) notFound()

  const { data: students } = await supabase
    .from('students')
    .select('*')
    .eq('active', true)
    .order('name')

  const { data: entries } = await supabase
    .from('participation_entries')
    .select('*')
    .eq('session_id', id)

  const scoreByStudent = new Map(
    ((entries as ParticipationEntry[] | null) ?? []).map((entry) => [entry.student_id, entry.score])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">
        Participation — {(session as ClassSession).session_date}
      </h1>
      <form action={saveParticipation.bind(null, id)} className="flex flex-col gap-2">
        {(students as Student[] | null)?.map((student) => (
          <label key={student.id} className="flex items-center justify-between gap-4">
            <span>{student.name}</span>
            <input
              type="number"
              name={`score-${student.id}`}
              min={0}
              max={100}
              step="0.1"
              defaultValue={scoreByStudent.get(student.id) ?? ''}
              className="w-24 rounded border px-2 py-1"
            />
          </label>
        ))}
        <button type="submit" className="mt-4 rounded bg-slate-900 px-3 py-2 text-white">
          Save participation
        </button>
      </form>
    </div>
  )
}
```

- [ ] **Step 4: Add the nav link**

Modify `app/teacher/layout.tsx`, adding after Attendance:

```tsx
<Link href="/teacher/participation">Participation</Link>
```

- [ ] **Step 5: Manually verify**

Run: `npm run dev`, log in, go to `/teacher/participation`, click a session,
enter scores, save, reload.
Expected: scores persist across reload.

- [ ] **Step 6: Commit**

```bash
git add lib/actions/participation.ts app/teacher/participation app/teacher/layout.tsx
git commit -m "feat: add participation entry"
```

---

## Task 10: Grade-Weight Settings

**Files:**
- Create: `lib/actions/weights.ts`
- Create: `app/teacher/weights/page.tsx`
- Modify: `app/teacher/layout.tsx`

**Interfaces:**
- Consumes: `GradeCategory`, `GradeWeight` from `lib/types.ts`
- Produces: `saveWeights(formData)` Server Action; `grade_weights` rows consumed by Task 13 and Task 14

- [ ] **Step 1: Write the weights Server Action**

`lib/actions/weights.ts`:
```ts
'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { GradeCategory } from '@/lib/types'

const CATEGORIES: GradeCategory[] = ['assignments', 'attendance', 'participation']

export async function saveWeights(formData: FormData) {
  const supabase = await createClient()

  const rows = CATEGORIES.map((category) => ({
    category,
    weight_percent: Number(formData.get(`weight-${category}`) ?? 0),
  }))

  await supabase.from('grade_weights').upsert(rows, { onConflict: 'category' })

  revalidatePath('/teacher/weights')
  revalidatePath('/')
}
```

- [ ] **Step 2: Write the weights page**

`app/teacher/weights/page.tsx`:
```tsx
import { createClient } from '@/lib/supabase/server'
import { saveWeights } from '@/lib/actions/weights'
import type { GradeWeight } from '@/lib/types'

export default async function WeightsPage() {
  const supabase = await createClient()
  const { data: weights } = await supabase.from('grade_weights').select('*')

  const weightByCategory = new Map(
    ((weights as GradeWeight[] | null) ?? []).map((weight) => [weight.category, weight.weight_percent])
  )

  return (
    <div className="max-w-sm">
      <h1 className="mb-4 text-lg font-semibold">Grade weights</h1>
      <p className="mb-4 text-sm text-slate-500">
        Weights don&apos;t need to add up to 100 — the final grade is normalized
        against whatever weight is actually set.
      </p>
      <form action={saveWeights} className="flex flex-col gap-3">
        {(['assignments', 'attendance', 'participation'] as const).map((category) => (
          <label key={category} className="flex items-center justify-between">
            <span className="capitalize">{category}</span>
            <input
              type="number"
              name={`weight-${category}`}
              defaultValue={weightByCategory.get(category) ?? 0}
              min={0}
              max={100}
              className="w-20 rounded border px-2 py-1"
            />
          </label>
        ))}
        <button type="submit" className="mt-2 rounded bg-slate-900 px-3 py-2 text-white">
          Save weights
        </button>
      </form>
    </div>
  )
}
```

- [ ] **Step 3: Add the nav link**

Modify `app/teacher/layout.tsx`, adding after Participation:

```tsx
<Link href="/teacher/weights">Grade weights</Link>
```

- [ ] **Step 4: Manually verify**

Run: `npm run dev`, log in, go to `/teacher/weights`, change the values,
save, reload.
Expected: the new values are reflected in the inputs after reload.

- [ ] **Step 5: Commit**

```bash
git add lib/actions/weights.ts app/teacher/weights app/teacher/layout.tsx
git commit -m "feat: add grade weight settings"
```

---

## Task 11: Business Idea Editor

**Files:**
- Create: `lib/actions/businessIdeas.ts`
- Create: `app/teacher/business-ideas/page.tsx`
- Modify: `app/teacher/layout.tsx`

**Interfaces:**
- Consumes: `BusinessIdea`, `Student` from `lib/types.ts`
- Produces: `saveBusinessIdea(studentId, formData)` Server Action; `business_ideas` rows consumed by Task 14

- [ ] **Step 1: Write the business idea Server Action**

`lib/actions/businessIdeas.ts`:
```ts
'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function saveBusinessIdea(studentId: string, formData: FormData) {
  const title = (formData.get('title') as string) ?? ''
  const description = (formData.get('description') as string) ?? ''

  const supabase = await createClient()
  await supabase
    .from('business_ideas')
    .upsert(
      { student_id: studentId, title, description, updated_at: new Date().toISOString() },
      { onConflict: 'student_id' }
    )

  revalidatePath('/teacher/business-ideas')
  revalidatePath('/')
}
```

- [ ] **Step 2: Write the business ideas page**

`app/teacher/business-ideas/page.tsx`:
```tsx
import { createClient } from '@/lib/supabase/server'
import { saveBusinessIdea } from '@/lib/actions/businessIdeas'
import type { BusinessIdea, Student } from '@/lib/types'

export default async function BusinessIdeasPage() {
  const supabase = await createClient()
  const { data: students } = await supabase
    .from('students')
    .select('*')
    .eq('active', true)
    .order('name')

  const { data: ideas } = await supabase.from('business_ideas').select('*')

  const ideaByStudent = new Map(
    ((ideas as BusinessIdea[] | null) ?? []).map((idea) => [idea.student_id, idea])
  )

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">Business ideas</h1>
      <div className="flex flex-col gap-6">
        {(students as Student[] | null)?.map((student) => {
          const idea = ideaByStudent.get(student.id)
          return (
            <form
              key={student.id}
              action={saveBusinessIdea.bind(null, student.id)}
              className="rounded border bg-white p-4"
            >
              <h2 className="mb-2 font-medium">{student.name}</h2>
              <input
                name="title"
                placeholder="Idea title"
                defaultValue={idea?.title ?? ''}
                className="mb-2 w-full rounded border px-3 py-2"
              />
              <textarea
                name="description"
                placeholder="Idea description"
                defaultValue={idea?.description ?? ''}
                rows={3}
                className="mb-2 w-full rounded border px-3 py-2"
              />
              <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
                Save
              </button>
            </form>
          )
        })}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Add the nav link**

Modify `app/teacher/layout.tsx`, adding after Grade weights:

```tsx
<Link href="/teacher/business-ideas">Business ideas</Link>
```

- [ ] **Step 4: Manually verify**

Run: `npm run dev`, log in, go to `/teacher/business-ideas`, fill in a title
and description for a student, save, reload.
Expected: the saved title/description repopulate the form after reload.

- [ ] **Step 5: Commit**

```bash
git add lib/actions/businessIdeas.ts app/teacher/business-ideas app/teacher/layout.tsx
git commit -m "feat: add business idea editor"
```

---

## Task 12: Materials Upload

**Files:**
- Create: `lib/actions/materials.ts`
- Create: `app/teacher/materials/page.tsx`
- Modify: `app/teacher/layout.tsx`

**Interfaces:**
- Consumes: `ClassSession`, `Material` from `lib/types.ts`; the `materials` Storage bucket created in Task 2
- Produces: `addMaterial(formData)` Server Action; `materials` rows consumed by Task 14

- [ ] **Step 1: Write the materials Server Action**

`lib/actions/materials.ts`:
```ts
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

  await supabase.from('materials').insert({ session_id: sessionId, label, kind, url })
  revalidatePath('/teacher/materials')
  revalidatePath('/')
}
```

- [ ] **Step 2: Write the materials page**

`app/teacher/materials/page.tsx`:
```tsx
import { createClient } from '@/lib/supabase/server'
import { addMaterial } from '@/lib/actions/materials'
import type { ClassSession, Material } from '@/lib/types'

export default async function MaterialsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const supabase = await createClient()
  const { data: sessions } = await supabase
    .from('class_sessions')
    .select('*')
    .order('session_date', { ascending: false })

  const { data: materials } = await supabase
    .from('materials')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-lg font-semibold">Materials</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <form action={addMaterial} encType="multipart/form-data" className="mb-6 flex flex-col gap-2">
        <select name="session_id" className="rounded border px-3 py-2">
          <option value="">No session</option>
          {(sessions as ClassSession[] | null)?.map((session) => (
            <option key={session.id} value={session.id}>
              {session.session_date}
            </option>
          ))}
        </select>
        <input name="label" placeholder="Label" required className="rounded border px-3 py-2" />
        <input name="link" placeholder="Link (Google Drive, etc.)" className="rounded border px-3 py-2" />
        <input name="file" type="file" className="rounded border px-3 py-2" />
        <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
          Add material
        </button>
      </form>
      <ul className="divide-y rounded border bg-white">
        {(materials as Material[] | null)?.map((material) => (
          <li key={material.id} className="px-4 py-2">
            <a href={material.url} target="_blank" rel="noreferrer" className="underline">
              {material.label}
            </a>{' '}
            <span className="text-xs text-slate-500">({material.kind})</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
```

- [ ] **Step 3: Add the nav link**

Modify `app/teacher/layout.tsx`, adding after Business ideas:

```tsx
<Link href="/teacher/materials">Materials</Link>
```

- [ ] **Step 4: Manually verify**

Run: `npm run dev`, log in, go to `/teacher/materials`. Add one material as
a pasted Drive link (no file) and one as an uploaded PDF (no link).
Expected: both appear in the list; the link opens the Drive URL; the file
opens the uploaded PDF from Supabase Storage. Then submit the form again
with a `.txt` file selected instead of a PDF/PNG/JPEG.
Expected: redirected back to `/teacher/materials` with "Only PDF, PNG, or
JPEG files are allowed" shown above the form.

- [ ] **Step 5: Commit**

```bash
git add lib/actions/materials.ts app/teacher/materials app/teacher/layout.tsx
git commit -m "feat: add materials upload"
```

---

## Task 13: Student Summary Helper and CSV Export

**Files:**
- Create: `lib/roster.ts`
- Create: `app/teacher/export/route.ts`

**Interfaces:**
- Consumes: `computeFinalGrade`, `CategoryScores` from `lib/grading.ts`; `Student`, `GradeEntry`, `AttendanceRecord`, `ParticipationEntry`, `GradeWeight` from `lib/types.ts`
- Produces: `buildStudentSummaries(students, grades, attendance, participation, weights): StudentSummary[]` and the `StudentSummary` interface from `lib/roster.ts` — used by this task's export route and by Task 14's public dashboard; a `GET` route at `/teacher/export` returning a CSV file

This task factors the "compute each student's final grade and attendance
stats from the four raw tables" logic into one shared function, since both
the CSV export and the public dashboard (Task 14) need exactly the same
per-student aggregation and must not duplicate it.

- [ ] **Step 1: Write the shared student summary helper**

`lib/roster.ts`:
```ts
import { computeFinalGrade } from './grading'
import type {
  AttendanceRecord,
  GradeEntry,
  GradeWeight,
  ParticipationEntry,
  Student,
} from './types'

export interface StudentSummary {
  student: Student
  finalGrade: number
  attendanceRecords: AttendanceRecord[]
}

export function buildStudentSummaries(
  students: Student[],
  grades: GradeEntry[],
  attendance: AttendanceRecord[],
  participation: ParticipationEntry[],
  weights: GradeWeight[]
): StudentSummary[] {
  return students.map((student) => {
    const studentGrades = grades.filter((entry) => entry.student_id === student.id)
    const studentAttendance = attendance.filter((record) => record.student_id === student.id)
    const studentParticipation = participation.filter((entry) => entry.student_id === student.id)

    const finalGrade = computeFinalGrade(
      {
        assignments: studentGrades.map((entry) => entry.score),
        attendanceStatuses: studentAttendance.map((record) => record.status),
        participationScores: studentParticipation.map((entry) => entry.score),
      },
      weights
    )

    return { student, finalGrade, attendanceRecords: studentAttendance }
  })
}
```

- [ ] **Step 2: Write the export route**

`app/teacher/export/route.ts`:
```ts
import { createClient } from '@/lib/supabase/server'
import { buildStudentSummaries } from '@/lib/roster'
import type {
  AttendanceRecord,
  GradeEntry,
  GradeWeight,
  ParticipationEntry,
  Student,
} from '@/lib/types'

export async function GET() {
  const supabase = await createClient()

  const [
    { data: students },
    { data: grades },
    { data: attendance },
    { data: participation },
    { data: weights },
  ] = await Promise.all([
    supabase.from('students').select('*').eq('active', true).order('name'),
    supabase.from('grade_entries').select('*'),
    supabase.from('attendance_records').select('*'),
    supabase.from('participation_entries').select('*'),
    supabase.from('grade_weights').select('*'),
  ])

  const summaries = buildStudentSummaries(
    (students as Student[] | null) ?? [],
    (grades as GradeEntry[] | null) ?? [],
    (attendance as AttendanceRecord[] | null) ?? [],
    (participation as ParticipationEntry[] | null) ?? [],
    (weights as GradeWeight[] | null) ?? []
  )

  const header = ['Name', 'Final Grade', 'Attendance %', 'Sessions Present', 'Sessions Total']
  const rows = summaries.map(({ student, finalGrade, attendanceRecords }) => {
    const present = attendanceRecords.filter(
      (record: AttendanceRecord) => record.status !== 'absent'
    ).length

    return [
      student.name,
      finalGrade.toFixed(1),
      attendanceRecords.length ? ((present / attendanceRecords.length) * 100).toFixed(0) : '0',
      String(present),
      String(attendanceRecords.length),
    ]
  })

  const csv = [header, ...rows].map((row) => row.join(',')).join('\n')

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': 'attachment; filename="classroom-ledger-export.csv"',
    },
  })
}
```

- [ ] **Step 3: Manually verify**

Run: `npm run dev`, log in, click "Export CSV" in the console nav (or visit
`/teacher/export` directly).
Expected: a CSV file downloads with one row per active student, matching
the grades/attendance entered in earlier tasks.

- [ ] **Step 4: Commit**

```bash
git add lib/roster.ts app/teacher/export
git commit -m "feat: add student summary helper and CSV export"
```

---

## Task 14: Public Dashboard

**Files:**
- Modify: `app/page.tsx` (replaces the Task 1 placeholder)

**Interfaces:**
- Consumes: `buildStudentSummaries`, `StudentSummary` from `lib/roster.ts`; `BusinessIdea`, `ClassSession`, `Material` from `lib/types.ts`
- Produces: the public, no-login root page

- [ ] **Step 1: Replace the placeholder with the real dashboard**

`app/page.tsx`:
```tsx
import { createClient } from '@/lib/supabase/server'
import { buildStudentSummaries } from '@/lib/roster'
import type {
  AttendanceRecord,
  BusinessIdea,
  ClassSession,
  GradeEntry,
  GradeWeight,
  Material,
  ParticipationEntry,
  Student,
} from '@/lib/types'

export default async function PublicDashboard() {
  const supabase = await createClient()

  const [
    { data: students },
    { data: grades },
    { data: attendance },
    { data: participation },
    { data: weights },
    { data: ideas },
    { data: sessions },
    { data: materials },
  ] = await Promise.all([
    supabase.from('students').select('*').eq('active', true).order('name'),
    supabase.from('grade_entries').select('*'),
    supabase.from('attendance_records').select('*'),
    supabase.from('participation_entries').select('*'),
    supabase.from('grade_weights').select('*'),
    supabase.from('business_ideas').select('*'),
    supabase.from('class_sessions').select('*').order('session_date', { ascending: true }),
    supabase.from('materials').select('*').order('created_at', { ascending: false }),
  ])

  const today = new Date().toISOString().slice(0, 10)
  const nextSession = ((sessions as ClassSession[] | null) ?? []).find(
    (session) => session.session_date >= today
  )

  const ideaByStudent = new Map(
    ((ideas as BusinessIdea[] | null) ?? []).map((idea) => [idea.student_id, idea])
  )

  const roster = buildStudentSummaries(
    (students as Student[] | null) ?? [],
    (grades as GradeEntry[] | null) ?? [],
    (attendance as AttendanceRecord[] | null) ?? [],
    (participation as ParticipationEntry[] | null) ?? [],
    (weights as GradeWeight[] | null) ?? []
  ).map(({ student, finalGrade }) => ({
    student,
    finalGrade,
    idea: ideaByStudent.get(student.id),
  }))

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-2 text-2xl font-semibold">Class dashboard</h1>
      <p className="mb-6 text-slate-600">
        {nextSession
          ? `Next class: ${nextSession.session_date}${nextSession.notes ? ` — ${nextSession.notes}` : ''}`
          : 'No upcoming class scheduled.'}
      </p>

      <h2 className="mb-3 text-lg font-semibold">Progress</h2>
      <div className="mb-8 overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b text-left text-sm text-slate-500">
              <th className="py-2">Name</th>
              <th className="py-2">Grade</th>
              <th className="py-2">Business idea</th>
            </tr>
          </thead>
          <tbody>
            {roster.map(({ student, finalGrade, idea }) => (
              <tr key={student.id} className="border-b">
                <td className="py-2">{student.name}</td>
                <td className="py-2">{finalGrade.toFixed(1)}</td>
                <td className="py-2">{idea?.title || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mb-3 text-lg font-semibold">Materials</h2>
      <ul className="divide-y rounded border bg-white">
        {((materials as Material[] | null) ?? []).map((material) => (
          <li key={material.id} className="px-4 py-2">
            <a href={material.url} target="_blank" rel="noreferrer" className="underline">
              {material.label}
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
```

- [ ] **Step 2: Manually verify**

Run: `npm run dev`, log out (or open a private browser window), visit `/`.
Expected: the page renders with no login prompt, showing the roster with
computed grades, the next scheduled class, and the materials list — matching
whatever data was entered in Tasks 5–12.

- [ ] **Step 3: Commit**

```bash
git add app/page.tsx
git commit -m "feat: add public class dashboard"
```

---

## Task 15: Deployment

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: nothing new
- Produces: a live, deployed instance

- [ ] **Step 1: Write setup instructions**

`README.md`:
```markdown
# Classroom Ledger

## Setup

1. Create a Supabase project at supabase.com.
2. In the SQL editor, run `supabase/migrations/0001_init_schema.sql`.
3. Under Authentication → Users, add one user — this is the teacher login.
4. Copy `.env.local.example` to `.env.local` and fill in the project's URL
   and anon key from Project Settings → API.
5. Run `npm install && npm run dev` to develop locally.

## Deploy

1. Push this repository to GitHub.
2. Import it into Vercel.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as
   environment variables in the Vercel project settings (same values as
   `.env.local`).
4. Deploy. The public dashboard is the root URL; the teacher console is
   `/teacher/login`.
```

- [ ] **Step 2: Push to GitHub and deploy to Vercel**

Run: create a new GitHub repository, `git remote add origin <url>`,
`git push -u origin main`. In Vercel, import the repository, set the two
environment variables from Step 1, and deploy.

Expected: the deployed URL shows the public dashboard at `/` and the
teacher console works end-to-end at `/teacher/login`, against the same
Supabase project used in local development.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add setup and deployment instructions"
```
