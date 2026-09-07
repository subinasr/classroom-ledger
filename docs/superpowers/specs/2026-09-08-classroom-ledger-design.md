# Classroom Ledger — Design Spec

Status: Approved for planning
Date: 2026-09-08
Related: [Classroom Ledger PRD](https://claude.ai/code/artifact/2f3bf488-2f8f-43ec-9dc6-711c476b7051)

## 1. Purpose

Replace spreadsheet-based tracking for one teacher, one class (< 30
students) with two surfaces:

- A **teacher console** for entering assignments, attendance, and
  participation, with weighted categories rolling up into a final
  grade per student.
- A **public class dashboard** (no login) where the class sees the
  schedule, materials, everyone's progress, and each student's
  business idea.

Scope is deliberately narrow: one teacher, one class, custom-built,
optimized for low ongoing maintenance by a solo, non-technical
operator — not for institutional scale.

## 2. Users & Access Model

| Surface | Access | Who |
|---|---|---|
| Public dashboard | No login, open URL | Students, anyone with the link |
| Teacher console | Password login (Supabase Auth) | Teacher only |

There is exactly one teacher account. "Authenticated" and "is the
teacher" are the same condition — no role table is needed.

**Accepted risk:** the public dashboard shows real student names next
to grades, attendance, and participation with no gating and no
search-engine-indexing restriction. This was raised explicitly and
confirmed as an intentional tradeoff for this context. Revisit if the
class moves into a more formal/institutional setting or the cohort
grows.

## 3. Architecture

- **Frontend + API:** a single Next.js app (App Router), deployed on
  Vercel.
- **Backend:** Supabase — Postgres for data, Auth for the teacher
  login, Storage for uploaded materials.
- **Public reads:** server-side data fetching using a restricted,
  read-only Supabase key. Row-Level Security policies allow `SELECT`
  only.
- **Teacher writes:** pages behind a Supabase Auth session check, using
  an authenticated client. RLS requires an authenticated session; it
  does not need to distinguish between users.

This keeps almost no backend code to write or maintain — auth, the
database, and file storage are all managed services — and a single
deploy target.

## 4. Components

**Public (no login):**
- Roster/progress view — name, current weighted grade, attendance
  record, latest participation score, business idea
- Next class — date/details of the upcoming session
- Materials library — past slides (Canva exports, PDFs) and reading
  links (Google Drive), organized by session

**Teacher console (login required):**
- Login
- Roster management — add/remove students (soft delete; history
  retained)
- Assignments — create assignment, enter score per student (tracking
  only, no student submission)
- Attendance — per session, per student: present / absent / late +
  free-text note
- Participation — per-session score per student
- Grade-weight settings — percentage weight per category
  (assignments/attendance/participation); not validated to sum to 100%
- Business idea editor — title + description, edited in place, no
  version history
- Materials upload — files or links, attached to a session
- CSV export — grades and attendance

**Shared:**
- Supabase client setup (browser + server variants)
- One pure utility function: weighted-grade calculation

## 5. Data Model

| Entity | Key fields | Notes |
|---|---|---|
| `students` | name, active | Soft-deleted on removal; history retained |
| `class_sessions` | date, notes | Cancelled sessions are simply never created |
| `assignments` | title, category | No submission attached |
| `grade_entries` | student, assignment, score | — |
| `attendance_records` | student, session, status, note | status: present / absent / late |
| `participation_entries` | student, session, score | — |
| `business_ideas` | student, title, description | Single current version, editable in place |
| `materials` | session, file_or_link | Files (Canva/PDF, via Supabase Storage) or Drive links |
| `grade_weights` | category, weight_percent | Not validated to sum to 100% |

## 6. Data Flow

1. Teacher logs in via Supabase Auth; session cookie gates the
   console routes.
2. Teacher writes (grades, attendance, participation, materials,
   business ideas, weights) go through the authenticated Supabase
   client; RLS requires a session but not a specific role.
3. The public dashboard is rendered server-side using a read-only key;
   RLS restricts it to `SELECT` across all tables.
4. The weighted final grade is computed by one pure function
   (`computeFinalGrade(entries, weights)`) shared between the public
   dashboard render and any teacher-side preview, so there's a single
   source of truth for the calculation.
5. CSV export queries grades + attendance directly and streams a CSV
   response — no separate export pipeline.

## 7. Error Handling

- Client-side validation on required fields and enums (attendance
  status, numeric scores).
- Grade-weight fields are intentionally **not** validated to sum to
  100% (accepted PRD decision) — teacher's responsibility.
- Upload failures (bad file type/size) surface inline on the upload
  form.
- Supabase query failures surface as a banner, not a crash; the public
  dashboard fails gracefully per-section (e.g. materials fail to load
  without taking down the roster view).

## 8. Testing Strategy

Kept deliberately lean for a low-maintenance, solo-operator project:

- **Unit tests** for `computeFinalGrade` — the one place subtle bugs
  actually bite (e.g. a category with zero entries, a weight of 0%,
  missing scores).
- **Manual/browser testing** for CRUD flows in the teacher console and
  for the public dashboard rendering.
- No end-to-end test suite — not worth the ongoing upkeep at this
  scale.

## 9. Out of Scope (v1)

- Student accounts or any form of student login
- Assignment submission or file upload by students
- Recurring schedule automation — sessions are entered manually
- Multi-teacher or multi-class support
- Grade-weight validation (sum-to-100% check)
- Search-engine indexing controls (robots/noindex)
- Version history for business ideas
- Duplicate-name disambiguation

## 10. Non-Functional Requirements

- **Hosting:** Vercel (app) + Supabase (data/auth/storage), both free
  tier at this scale.
- **Scale:** under 30 students, one class — simple forms/tables are
  sufficient; no bulk-entry grid UI needed.
- **System of record:** the platform is authoritative for
  grades/attendance; CSV export is the portability/backup mechanism.

## 11. Open Items (not blocking v1)

- Password reset/recovery flow for the teacher account
- Backup cadence beyond on-demand CSV export
- UX for bulk entry if the cohort grows past ~30 students
- Whether to revisit public visibility if this moves to a more formal
  setting
