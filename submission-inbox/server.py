#!/usr/bin/env python3
"""Static file server + local API for the Submission Inbox app.

  POST /api/refetch  — runs fetch.py + convert.py (the Refetch button)
  POST /api/sync     — pushes grades + notes to Classroom Ledger / Supabase

Binds to localhost only. The Supabase service-role key stays here on the
server; it is never sent to the browser.

    python3 server.py [PORT]      # default 8000
"""
import json
import os
import subprocess
import sys
import threading
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "web", "data.json")
GSEP = "␟"  # key separator: "<student>␟<assignment>" (matches the web app)
_lock = threading.Lock()


def load_dotenv(path=None):
    """Minimal .env loader (no deps); does not override existing env vars."""
    path = path or os.path.join(ROOT, ".env")
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, _, v = line.partition("=")
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def sb_get(url, key, path):
    req = urllib.request.Request(f"{url}/rest/v1/{path}",
        headers={"apikey": key, "Authorization": f"Bearer {key}"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())


def sb_upsert(url, key, table, rows, on_conflict):
    if not rows:
        return 0
    req = urllib.request.Request(
        f"{url}/rest/v1/{table}?on_conflict={on_conflict}",
        data=json.dumps(rows).encode(), method="POST",
        headers={"apikey": key, "Authorization": f"Bearer {key}",
                 "Content-Type": "application/json",
                 "Prefer": "resolution=merge-duplicates,return=minimal"})
    try:
        with urllib.request.urlopen(req, timeout=60):
            return len(rows)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{table} {e.code}: {e.read().decode()[:200]}") from None


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def do_POST(self):
        path = self.path.rstrip("/")
        if path == "/api/refetch":
            self.handle_refetch()
        elif path == "/api/sync":
            self.handle_sync()
        else:
            self.send_json(404, {"ok": False, "error": "not found"})

    def handle_refetch(self):
        if not _lock.acquire(blocking=False):
            self.send_json(409, {"ok": False, "error": "A refetch is already running."})
            return
        try:
            steps = []
            for script in ("fetch.py", "convert.py"):
                p = subprocess.run(
                    [sys.executable, script], cwd=ROOT,
                    capture_output=True, text=True, timeout=600,
                )
                steps.append({"script": script, "code": p.returncode,
                              "tail": (p.stdout or "")[-600:] + (p.stderr or "")[-300:]})
                if p.returncode != 0:
                    # surface the real reason (last error line) to the UI
                    err = (p.stderr or p.stdout or "").strip()
                    detail = err.splitlines()[-1] if err else f"{script} exited {p.returncode}"
                    self.send_json(500, {"ok": False, "error": detail,
                                         "script": script, "steps": steps})
                    return
            gen, count = None, None
            try:
                d = json.load(open(DATA, encoding="utf-8"))
                gen, count = d.get("generatedAt"), len(d.get("submissions", []))
            except Exception:
                pass
            self.send_json(200, {"ok": True, "generatedAt": gen, "count": count,
                                 "steps": steps})
        except subprocess.TimeoutExpired:
            self.send_json(504, {"ok": False, "error": "Refetch timed out."})
        finally:
            _lock.release()

    def handle_sync(self):
        """Push grades (keyed "<student>␟<assignment>") to Supabase grade_entries.
        Notes are deliberately NOT sent — they stay local."""
        load_dotenv()
        url = (os.environ.get("SUPABASE_URL") or "").rstrip("/")
        key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or ""
        if not url or not key:
            self.send_json(400, {"ok": False, "error":
                "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in submission-inbox/.env"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
            payload = json.loads(self.rfile.read(length) or b"{}")
        except Exception:
            self.send_json(400, {"ok": False, "error": "bad request body"})
            return
        grades = payload.get("grades") or {}   # {"name␟label": score}

        try:
            students = sb_get(url, key, "students?select=id,name")
            assignments = sb_get(url, key, "assignments?select=id,title")
        except Exception as e:
            self.send_json(502, {"ok": False, "error": f"Could not read Supabase: {e}"})
            return
        smap = {s["name"].strip().lower(): s["id"] for s in students}
        amap = {a["title"].strip().lower(): a["id"] for a in assignments}

        grade_rows = []
        miss_students, miss_assignments = set(), set()
        for k, score in grades.items():
            name, _, label = k.partition(GSEP)
            sid = smap.get(name.strip().lower())
            aid = amap.get(label.strip().lower())
            if sid is None: miss_students.add(name); continue
            if aid is None: miss_assignments.add(label); continue
            grade_rows.append({"student_id": sid, "assignment_id": aid, "score": score})

        try:
            sb_upsert(url, key, "grade_entries", grade_rows, "student_id,assignment_id")
        except Exception as e:
            self.send_json(502, {"ok": False, "error": f"Upsert failed: {e}"})
            return
        self.send_json(200, {"ok": True, "gradesSynced": len(grade_rows),
            "unmatchedStudents": sorted(miss_students),
            "unmatchedAssignments": sorted(miss_assignments)})

    def send_json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        # don't cache data.json so a refetch is reflected immediately
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a):
        pass


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    os.chdir(ROOT)
    load_dotenv()
    # localhost only — the server holds the Supabase service-role key.
    httpd = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    url = f"http://localhost:{port}/web/"
    print(f"Serving on {url}  (Ctrl+C to stop)")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
