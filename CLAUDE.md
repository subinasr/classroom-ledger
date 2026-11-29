# Classroom Ledger — context for Claude

Two parts live in this repo:

1. **The app** (`app/`, `lib/`, `components/`, `supabase/`) — Next.js 15 + Supabase +
   Tailwind + TypeScript. The authoritative store for students, assignments, grades
   (`grade_entries`), attendance, participation, and weights. Public dashboard at `/`,
   teacher console at `/teacher`. Deploys to Vercel from the `deploy` branch
   (`.github/workflows/deploy.yml`).

2. **`submission-inbox/`** — a **local operator tool** (Python + static HTML, stdlib
   only) that pulls assignment submissions from the teacher's Gmail over IMAP, lets the
   teacher read and grade them, and pushes grades into the ledger. It is **not** part of
   the Next build or the Vercel deploy. Full docs: `submission-inbox/README.md` and
   `submission-inbox/INTEGRATION.md`.

## Running

- App: `npm install && npm run dev`.
- Submission inbox: `cd submission-inbox && ./serve.sh` → http://localhost:8000/web/
  (needs `submission-inbox/.env`, copied from `.env.example`).

## Submission inbox — how it works & key decisions

- **Pipeline:** `fetch.py` (IMAP, incremental; `--full` = clean re-download) →
  `convert.py` (docx/pages → PDF; **spreadsheets are NOT converted** — rendered in the
  browser as a table via SheetJS) → `server.py` serves the app (localhost only) and
  exposes `POST /api/refetch` and `POST /api/sync`.
- **UI:** top bar has three tabs — **Dashboard**, **Grading**, **Settings** (`VIEW` state).
  - **Dashboard** has sub-views (`DASHVIEW`): *Overview* (tiles + per-assignment cards +
    completion matrix), *Not submitted* (full-text list of who's missing each assignment),
    *Feedback summaries* (heuristic per-assignment notes — see below).
  - **Grading** is the review UI: left nav lists *By Assignment* / *By Student* (`MODE`),
    centre document viewer, right notes/grade panel. Left and right panels collapse
    (persisted); a "Show ungraded only" filter hides already-graded work; xlsx/xls/csv/ods
    preview inline as a table.
  - **Settings** holds Export (one JSON), Import, and Send grades to Ledger.
- **Feedback summaries (heuristic, no LLM):** Dashboard → Feedback builds a short per-graded-
  assignment summary from the grades + notes you entered — average/band, score spread, and
  the words that recur across that assignment's notes (`genFeedback`/`topThemes`). Cached in
  localStorage (`subrev_feedback_v1`); **♻ Regenerate** (per card or all) recomputes it.
- **Assignments (A1–A6):** graded → **A1** `Assignment 1 · Prompting`, **A2**
  `Assignment 2 · SWOT Analysis`, **A3** `Assignment 3 · Launch Pitch`, **A5** `Pivot Tables`,
  **A6** `Data Cleaning` (Himali Coffee dataset, from Oct 28). Ungraded → `Business Idea`
  (preliminary), `Classwork · Elevator Pitch`, **A4** `Email Challenge` (tracked), `Uncredited`.
  Note A4/A5/A6 are display labels; internal bucket strings stay `Email Challenge` /
  `Pivot Tables` / `Data Cleaning` so grade keys don't orphan. Classified first by the
  subject's assignment code (`fetch.py:CODE_MAP`, per `SUBMISSION_GUIDE.md`), then keywords
  and date; reassignable in the UI. Only graded ones count toward averages. The graded set
  lives in `fetch.py:GRADED` and `web/index.html:GRADED` (keep in sync; see `ASSIGNMENTS.md`).
- **Grades:** per **(student, assignment)**, scale **0–1** (step 0.1). Authored grades
  seeded in `web/grades.json`; in-app edits live in browser localStorage, layered on top.
- **Multi-assignment emails:** an attachment can be *copied to another assignment* (in
  the viewer, under the open file) so one email counts toward several assignments —
  the student then shows submitted + gradable for each. Stored per-file in localStorage
  (`subrev_filecopy_v1`), keyed `"<submissionId>#<itemIndex>"`, and carried in the export.
  The viewer's grade panel shows one grade row per graded assignment the email covers.
- **Roster:** 26 students in `fetch.py:ROSTER`; former students dropped via `EXCLUDED`.
  Counts reconcile (submitted + missing = 26 per graded assignment).
- **Stable, machine-independent IDs:** each submission id = SHA1 of the email Message-ID;
  grades keyed `"<student>␟<assignment>"` (`␟` = U+241F). So grades, notes, and
  reassignments are portable across laptops that fetch the same mailbox.
- **⬆ Send grades to Ledger:** button → `/api/sync` → upserts `grade_entries` (grades
  **only**; notes stay local, not exposed to students). Needs `SUPABASE_URL` +
  `SUPABASE_SERVICE_ROLE_KEY` in `submission-inbox/.env` (held by the local server,
  never sent to the browser).
- **Co-grader transfer:** one **Export (one JSON)** file carries grades + notes +
  reassignments + per-file copies + freshness metadata, each stamped with a per-key
  **edit time** (`editTs`, localStorage `subrev_editts_v1`). Import **merges newest-wins
  per key** — an incoming value applies only if its edit time ≥ the local one (missing
  stamp = oldest), so a recent local edit is never clobbered by an older import. Import is
  still **blocked** if the importer is behind (references emails not fetched there, or an
  older mailbox) with a prompt to refetch first; the reverse (importer has newer mail) is
  fine and leaves unreferenced emails untouched.

## Status / open items

- `submission-inbox/` was merged in from the old standalone `subina-maam` folder (which
  can now be deleted — its live data was copied into `submission-inbox/`).
- Before the ledger sync works, Supabase must have matching `students` (names) and
  `assignments` with the 3 titles above. Not yet created/verified.
- Score scale: the tool uses 0–1; keep every ledger assignment on one scale so
  `computeFinalGrade` (`lib/grading.ts`, which averages) isn't skewed — see INTEGRATION.md.
- Possible next step: a `/teacher/submissions` route to fold the review UI into the app
  and write `grade_entries` directly, retiring `web/grades.json`.
