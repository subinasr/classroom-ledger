# Submission Inbox

A **local operator tool** for the teacher: it pulls assignment submissions out of
the teacher's Gmail over IMAP, organizes them per assignment, and serves a browser
app to **read each submission and grade it**.

Grades are keyed per **(student, assignment)** — the same shape as Classroom
Ledger's `grade_entries(student_id, assignment_id, score)` — so they can be synced
into the ledger. See [INTEGRATION.md](./INTEGRATION.md) for how the two fit together.

> This is a standalone Python + static-HTML tool. It runs on the teacher's machine
> and is **not** part of the Next.js app and **not** deployed to Vercel. It lives
> here so the grade source and the grade store travel together while we merge them.

## Requirements

- Python 3 (standard library only — no `pip install`).
- LibreOffice (`soffice`) for converting `.docx`/`.pages` submissions to PDF so they
  preview in the browser. Optional; without it those files are download-only.
- A browser.

## Setup

```bash
cd submission-inbox
cp .env.example .env          # then edit .env and paste the Gmail App Password
```

The password is a Google **App Password** (`myaccount.google.com/apppasswords`,
requires 2-Step Verification), not the account password. `.env` is gitignored.

## Use

```bash
python3 fetch.py      # pull submissions over IMAP -> submissions/ + web/data.json
python3 convert.py    # convert docx/pages -> PDF for in-browser preview
./serve.sh            # serve at http://localhost:8000/web/
```

- `fetch.py` is **incremental** by default (only new mail since the last run);
  `python3 fetch.py --full` does a clean, complete re-download.
- In the app, the **🔄 Refetch emails** button runs `fetch.py` + `convert.py` for you.
- Stop the server with `Ctrl+C`. Use `./serve.sh 8080` for a different port.

## The app

- **Dashboard** — per-assignment completion, a student × assignment matrix, and grade
  averages.
- **By Assignment / By Student** — browse submissions, read the document in an iframe
  (Google Docs/Drive/Canva links open inline, or "Open in new tab").
- **Grading** — per (student, assignment), 0–1 in 0.1 steps. The graded assignments
  (A1 Prompting, A2 SWOT, A3 Launch Pitch, A5 Pivot Tables, A6 Data Cleaning) count
  toward averages; Business Idea, Classwork and A4 Email Challenge are ungraded. See
  [ASSIGNMENTS.md](./ASSIGNMENTS.md) and [SUBMISSION_GUIDE.md](./SUBMISSION_GUIDE.md).
- **Multi-assignment emails** — if one email has files for several assignments, use
  **Copy to…** under the open file to also count it for another assignment. The grade
  panel then shows one grade per assignment the email covers.
- **Notes**, **reassign** the email's default assignment, **light/dark theme**.
- **Export (one JSON)** — a single merged file with grades, notes, and reassignments
  (plus a full ZIP of files via `python3 make_export.py`).

## Sync grades to Classroom Ledger (the "⬆ Send grades to Ledger" button)

Pushes **only grades** for the graded assignments into Supabase `grade_entries`.
**Notes stay local** (not exposed to students). Everything else — fetching, files,
the review UI, notes — stays on your machine.

Setup once:

1. Make sure the ledger's `students` (names) and `assignments` (titles
   `Assignment 1 · Prompting`, `Assignment 2 · SWOT Analysis`,
   `Assignment 3 · Launch Pitch`, `Pivot Tables`, `Data Cleaning`) exist and match.
2. Put `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env`.

The service-role key stays in the local server (bound to `127.0.0.1`) and is never
sent to the browser. The button reports how many grades synced and lists any
students/assignments it couldn't match (fix the name/title in the ledger, then
re-sync). See [INTEGRATION.md](./INTEGRATION.md).

## Sharing with a co-grader (one JSON export → import)

Grading can be split across two machines fetching the **same** mailbox:

- **Export (one JSON)** writes `submission-inbox-export.json` — grades (per
  student+assignment), notes and reassignments (per email, by stable Message-ID
  hash), plus the newest email date you've fetched. One file, everything in it.
- The other person drops that file into their **Import** box. If their mailbox is
  **behind** yours (older newest-email date, or the file references emails they
  haven't fetched), the import is **blocked** with a prompt to **🔄 Refetch first,
  then import again** — so a note/grade/reassignment never lands on a missing email.

## Files

| File | Role |
|---|---|
| `fetch.py` | IMAP fetch → `submissions/` + `web/data.json` (classifier + roster inside) |
| `convert.py` | docx/pages → PDF via LibreOffice |
| `scout.py` | read-only mailbox inspector (debugging) |
| `server.py` | static server + `/api/refetch` endpoint |
| `serve.sh` | launches `server.py` |
| `make_export.py` | bundles everything into `submissions_export.zip` |
| `web/index.html` | the review/grading app |
| `web/grades.json` | authored grades, keyed `"<student>␟<assignment>"` (committed) |

## Data & privacy (gitignored)

`.env` (secret), `submissions/` (downloaded student work, large + PII), and
`web/data.json` (regenerable manifest with student data) are **not** committed.
`web/grades.json` (the authored grades) **is** committed as the current grade source
until they're migrated into the ledger — see [INTEGRATION.md](./INTEGRATION.md).
