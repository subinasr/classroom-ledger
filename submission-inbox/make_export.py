#!/usr/bin/env python3
"""Bundle everything into a single ZIP: all submission files, the manifest,
and a Markdown report. If you've exported from the web app ("Export
notes+grades") and saved the file in this folder, the report will include your
notes, grades, and any reassignments.
"""
import datetime
import json
import os
import zipfile

WEB = "web"
DATA = os.path.join(WEB, "data.json")
# App export filename (new, then legacy fallback).
BACKUP_NAMES = ["submission-inbox-export.json", "submission-notes-backup.json"]
OUT = "submissions_export.zip"


def fmt(iso):
    if not iso:
        return "unknown"
    try:
        return datetime.datetime.fromisoformat(iso).strftime("%Y-%m-%d %H:%M")
    except Exception:
        return iso


def main():
    data = json.load(open(DATA, encoding="utf-8"))
    notes, overrides, grades = {}, {}, {}
    # Seed grades from the gradebook file, then let the app backup override.
    seed_path = os.path.join(WEB, "grades.json")
    if os.path.exists(seed_path):
        grades.update(json.load(open(seed_path, encoding="utf-8")))
    backup = next((n for n in BACKUP_NAMES if os.path.exists(n)), None)
    if backup:
        b = json.load(open(backup, encoding="utf-8"))
        notes, overrides = b.get("notes", {}), b.get("overrides", {})
        grades.update(b.get("grades", {}))
        print(f"Merged {len(notes)} notes, {len(overrides)} reassignments from {backup}.")
    print(f"{len(grades)} grades in report.")

    def assign_of(s):
        return overrides.get(s["id"], s["assignment"])

    def grade_of(s):  # grades are keyed per (student, assignment)
        return grades.get(s["student"] + "␟" + assign_of(s))

    def fmt_g(v):
        return "" if v is None else (str(int(v)) if float(v).is_integer() else f"{v}")

    # build report
    groups = {}
    for s in data["submissions"]:
        groups.setdefault(assign_of(s), []).append(s)
    roster = data["roster"]
    lines = [f"# Submission Report", "",
             f"_{data['account']} — generated {datetime.datetime.now():%Y-%m-%d %H:%M}_", ""]
    for a in sorted(groups):
        subs = sorted(groups[a], key=lambda s: s["student"])
        submitted = {s["student"] for s in subs}
        lines.append(f"## {a}  ({len(submitted)} submitted)\n")
        lines.append("| Student | Grade | Submitted | Files | Notes |")
        lines.append("|---|---|---|---|---|")
        for s in subs:
            files = ", ".join(f["filename"] for f in s["files"]) or \
                    ", ".join(l["kind"] for l in s["links"])
            note = notes.get(s["id"], "").replace("\n", " ").replace("|", "\\|")
            grade = fmt_g(grade_of(s))
            lines.append(f"| {s['student']} | {grade} | {fmt(s['date'])} | {files} | {note} |")
        missing = [r for r in roster if r not in submitted]
        if missing:
            lines.append(f"\n**Not submitted:** {', '.join(missing)}")
        lines.append("")
    report = "\n".join(lines)

    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("REPORT.md", report)
        z.write(DATA, "data.json")
        for root, _, files in os.walk("submissions"):
            for fn in files:
                p = os.path.join(root, fn)
                z.write(p, p)  # keep submissions/<assignment>/<student>/<file>
    size = os.path.getsize(OUT) / 1e6
    print(f"Wrote {OUT} ({size:.1f} MB) with REPORT.md + data.json + all files.")


if __name__ == "__main__":
    main()
