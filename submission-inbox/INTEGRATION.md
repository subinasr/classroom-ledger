# Integration: Submission Inbox → Classroom Ledger

This tool produces **grades**; Classroom Ledger **stores** them. The tool runs
locally; the **⬆ Send grades to Ledger** button pushes grades into Supabase.

**Grades go to the ledger. Notes do not** — notes (and reassignments) stay local
and travel between graders only via the one-JSON export (so they're never exposed
to students). This doc is the contract for the grade sync.

## The one mapping that matters

Submission Inbox grades a submission per **(student, assignment)**. Classroom
Ledger stores grades the same way:

```
grade_entries (student_id uuid, assignment_id uuid, score numeric,
               unique (student_id, assignment_id))
```

So a synced grade is a straight upsert — the same operation `saveGradesGrid`
(`lib/actions/assignments.ts`) already performs:

```ts
supabase.from('grade_entries')
  .upsert(rows, { onConflict: 'student_id,assignment_id' })
```

### How each field resolves

| Submission Inbox | Classroom Ledger | How they join |
|---|---|---|
| student name (`web/grades.json` key, `ROSTER` in `fetch.py`) | `students.id` | match on `students.name` (normalized); `students.roll_number` is the stable key once reconciled |
| graded assignment label (`GRADED` in `fetch.py`) | `assignments.id` | match on `assignments.title` |
| score `0.0–1.0` (0.1 steps) | `grade_entries.score` (numeric) | copy as-is, or rescale — **decision below** |

`grades.json` keys are `"<student name>␟<assignment label>"` (`␟` = U+241F), e.g.
`"Aabiskar Paudel␟Assignment 1 · Prompting": 0.5`.

## The graded assignments

Only these count (the tool's `GRADED`), and they need matching rows in
`assignments`:

1. `Assignment 1 · Prompting`
2. `Assignment 2 · SWOT Analysis`
3. `Assignment 3 · Launch Pitch`
4. `Pivot Tables`
5. `Data Cleaning`

`Business Idea`, `Classwork · Elevator Pitch`, `Email Challenge`, and `Uncredited`
are **not** graded and should not become `grade_entries`.

## Decisions to settle before syncing

1. **Roster is authoritative in the ledger.** `students` (with `roll_number`) wins.
   The tool's `ROSTER` list must reconcile to it by name; mismatches (spelling,
   students who left) are resolved on the ledger side, then reflected in `fetch.py`.
2. **Assignment titles must match exactly** (or a label→title map is maintained),
   so the join is unambiguous.
3. **Score scale.** The tool uses `0–1`. `grade_entries.score` is an unconstrained
   `numeric`, and `computeFinalGrade` (`lib/grading.ts`) **averages** assignment
   scores. If other assignments are entered on a different scale (e.g. 0–100), mixing
   them skews the average — pick one scale for all assignments and apply it here
   (store `0–1`, or multiply by 100 on sync).

## How the sync works (implemented)

The **⬆ Send grades to Ledger** button → `POST /api/sync` in `server.py`:

1. The browser sends grades only, keyed `"<student>␟<assignment>"`, graded
   assignments only. (Notes are never sent.)
2. The local server reads `students` and `assignments` from Supabase, builds
   name→id and title→id maps, resolves each grade, and upserts `grade_entries`
   (`on_conflict=student_id,assignment_id`, idempotent).
3. It returns a count plus any unmatched students/assignments to fix in the ledger.

The Supabase **service-role key** lives in `submission-inbox/.env` and is used by
the local server only (bound to `127.0.0.1`); it never reaches the browser.

## Co-grader transfer (notes included, local only)

Two people grading the **same** mailbox share work via **Export (one JSON)** →
**Import**. The file carries grades, notes, reassignments, and per-file copies (keyed
by stable Message-ID hash), each with a per-key **edit time**, plus the exporter's
newest-email date.

- **Merge is newest-wins per key.** An incoming grade/note/reassignment/copy is applied
  only when its edit time ≥ the local one (a missing stamp counts as oldest), so
  concurrent edits to *different* items both survive and a recent local edit is never
  overwritten by an older import. The import alert reports how many local edits it kept.
- **Freshness guard.** Import refuses if the receiver is **behind** (missing referenced
  emails or an older mailbox) and prompts a refetch first. The reverse — the receiver has
  **newer** mail than the export — is allowed; those unreferenced emails are left as-is.

This keeps work flowing between graders without putting notes in the ledger.

## Decisions / open

- **Score scale.** The tool uses `0–1`; `grade_entries.score` is unconstrained and
  `computeFinalGrade` (`lib/grading.ts`) **averages** assignment scores — keep all
  assignments on one scale (store `0–1`, or multiply by 100 on sync) so averages
  aren't skewed.
- **Optional Step (future):** a `/teacher/submissions` route in the Next.js app could
  fold the review UI into the ledger and write `grade_entries` directly, retiring
  `web/grades.json` as the local grade source.
