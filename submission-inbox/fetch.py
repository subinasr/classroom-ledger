#!/usr/bin/env python3
"""Fetch student assignment submissions over IMAP and organize them.

Output:
  submissions/<assignment>/<student>/<files>   downloaded attachments + inline bodies
  web/data.json                                 manifest consumed by the frontend

Credentials come from .env (IMAP_USER, IMAP_PASS, IMAP_HOST, IMAP_MAILBOX).
Read-only against the mailbox; it only downloads.
"""
import datetime
import email
import hashlib
import imaplib
import json
import os
import re
import shutil
import sys
import time
from email.header import decode_header, make_header
from email.utils import parseaddr, parsedate_to_datetime


# ---------------------------------------------------------------- roster ----
ROSTER = [
    "Aabiskar Paudel", "Abhilasha Layal Malla", "Abhinav Dhaugoda",
    "Alvin Maharjan", "Anwesha Mishra", "Artakya Agrawal", "Ervin Shrestha",
    "Evan Bhattachan", "Jebin Pradhan", "Kritish Maharjan", "Lijam Chamlagai",
    "Nilisha Chaudhary", "Pramoditti Pokharel", "Rihana Bajracharya",
    "Ritesh Poddar", "Rounak Acharya", "Sampurna Dhakal", "Sandesh Khadayat",
    "Sanil Kumar Thapa Magar", "Sanisha Lageju", "Saumya Sigdel",
    "Sedika Prasai", "Shreeyamshu Thapaliya", "Sneha Kunwor",
    "Souryan Shrestha", "Sujal Ramdam",
]
# first-name (lowercase) -> canonical roster name, for matching emails like
# "aabiskar2030@kcm.edu.np" and display names.
FIRST_TO_NAME = {name.split()[0].lower(): name for name in ROSTER}
TEACHER = "subina.sharma@kcm.edu.np"

# Former students who have left the class — ignore their mail entirely.
# Matched by the first-name token of the email local part or display name.
EXCLUDED = {"shradika", "aastha"}


# ------------------------------------------------------- assignments ---------
# Graded exercises + ungraded buckets + a catch-all. Best-guess classification
# from the subject's assignment code (see SUBMISSION_GUIDE.md), then keywords
# and date; reassign freely in the UI.
BIZ = "Business Idea"                       # preliminary assessment — NOT graded
A1 = "Assignment 1 · Prompting"            # random question, prompt, re-verify, iterate
A2 = "Assignment 2 · SWOT Analysis"
A3 = "Assignment 3 · Launch Pitch"
CLASS = "Classwork · Elevator Pitch"        # NOT graded
EMAIL = "Email Challenge"                   # A4 · submitted but NOT graded
PIVOT = "Pivot Tables"                      # A5 · graded
DATACLEAN = "Data Cleaning"                 # A6 · graded (Himali Coffee dataset)
A_UNCREDITED = "Uncredited"
ASSIGNMENTS = [BIZ, A1, A2, A3, CLASS, EMAIL, PIVOT, DATACLEAN, A_UNCREDITED]
GRADED = [A1, A2, A3, PIVOT, DATACLEAN]

# Assignment code (A1–A6) -> bucket, matching the subject-line convention.
CODE_MAP = {"1": A1, "2": A2, "3": A3, "4": EMAIL, "5": PIVOT, "6": DATACLEAN}


def classify(subject, body, date_iso=""):
    subj = (subject or "").lower()
    t = f"{subject} {body}".lower()
    d = (date_iso or "")[:10]
    # Explicit code in the subject ("A4", "Assignment 4", per SUBMISSION_GUIDE.md).
    # Most reliable — wins over keyword guesses; read from the subject only.
    m = re.search(r"\b(?:a|assignment)\s*0*([1-6])\b", subj)
    if m:
        return CODE_MAP[m.group(1)]
    # Ungraded classwork (check "elevator" before generic "pitch").
    if "elevator" in t:
        return CLASS
    # Email Challenge (ungraded, but tracked).
    if any(k in t for k in ["email challenge", "email challange"]):
        return EMAIL
    # Data Cleaning exercise (Himali Coffee dataset), from Oct 28 on.
    if any(k in t for k in ["data cleaning", "cleaned data", "clean the data",
                            "cleaning the data", "himali"]) and (not d or d >= "2026-10-28"):
        return DATACLEAN
    # Pivot Tables.
    if "pivot" in t:
        return PIVOT
    # Non-assignment extras.
    if any(k in t for k in ["hrpd", "personal development", "pdp"]):
        return A_UNCREDITED
    # Assignment 3 — Launch Pitch.
    if any(k in t for k in ["launch pitch", "business pitch", "startup", "start up",
                            "pitching", "pitch"]):
        return A3
    # Assignment 2 — SWOT / PESTLE / Porter analysis.
    if any(k in t for k in ["swot", "pestle", "pestel", "porter", "business analysis"]):
        return A2
    # Assignment 1 — Prompting (question, prompt, iterate, re-verify).
    if any(k in t for k in ["prompt", "iterate", "verif", "craft", "step",
                            "custom instruction", "customization"]):
        return A1
    # Business Idea — preliminary.
    if "business idea" in t:
        return BIZ
    # Name-only / roll-number-only subjects: fall back to the active date window.
    if d and d <= "2026-09-18":
        return BIZ
    if d and d <= "2026-10-01":
        return A1
    if d and d <= "2026-10-09":
        return A2
    if d and d <= "2026-10-15":
        return A3
    return A_UNCREDITED


# ------------------------------------------------------------- helpers ------
def load_dotenv(path=".env"):
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, val = line.partition("=")
            os.environ.setdefault(key.strip(), val.strip().strip('"').strip("'"))


def decode(value):
    if not value:
        return ""
    try:
        return str(make_header(decode_header(value)))
    except Exception:
        return value


def slug(text):
    text = re.sub(r"[^\w\s.\-]", "", text).strip()
    text = re.sub(r"\s+", "_", text)
    return text[:120] or "untitled"


def match_student(name, addr):
    """Return canonical roster name for a sender, or None if not a student."""
    addr = (addr or "").lower()
    # drop former students regardless of how they appear
    local_first = re.sub(r"[\d._@-].*$", "", addr) if addr else ""
    disp_first = re.sub(r"[^a-z].*$", "", decode(name).lower().strip()) if name else ""
    if local_first in EXCLUDED or disp_first in EXCLUDED:
        return None
    # direct school email: firstname+digits@kcm.edu.np
    if addr.endswith("@kcm.edu.np") and addr != TEACHER:
        local = addr.split("@")[0]
        first = re.sub(r"[\d._-].*$", "", local)  # strip trailing digits/punct
        if first in FIRST_TO_NAME:
            return FIRST_TO_NAME[first]
        # unknown kcm student not on roster -> use display name or local part
        return decode(name) or local
    # Google share notifications: address is a google noreply, but the display
    # name is "<Student> (via Google Docs)" / "(Canva)" etc.
    disp = decode(name)
    cleaned = re.sub(r"\(.*?\)", "", disp).strip()
    first = cleaned.split()[0].lower() if cleaned else ""
    if first in FIRST_TO_NAME and ("google" in addr or "canva" in addr or "noreply" in addr):
        return FIRST_TO_NAME[first]
    return None


URL_RE = re.compile(r"https?://[^\s<>\")]+")


def to_embed(url):
    """Return (kind, embed_url) for a real document link, else None.
    Embed URLs are public-preview forms that render inside an <iframe>.
    IDs are case-sensitive, so match case-insensitively but keep original case."""
    url = url.rstrip(".,);")
    IC = re.IGNORECASE
    m = re.search(r"docs\.google\.com/(document|presentation|spreadsheets)/d/([\w-]+)", url, IC)
    if m:
        typ = m.group(1).lower()
        kind = {"document": "Google Docs", "presentation": "Google Slides",
                "spreadsheets": "Google Sheets"}[typ]
        return kind, f"https://docs.google.com/{typ}/d/{m.group(2)}/preview"
    m = re.search(r"drive\.google\.com/file/d/([\w-]+)", url, IC)
    if m:
        return "Google Drive", f"https://drive.google.com/file/d/{m.group(1)}/preview"
    m = re.search(r"drive\.google\.com/(?:open\?id=|.*[?&]id=)([\w-]+)", url, IC)
    if m:
        return "Google Drive", f"https://drive.google.com/file/d/{m.group(1)}/preview"
    m = re.search(r"canva\.com/design/([\w-]+)", url, IC)
    if m:
        return "Canva", f"https://www.canva.com/design/{m.group(1)}/view?embed"
    return None  # drop help/policy/footer links


def extract_links(body):
    seen, out = set(), []
    for url in URL_RE.findall(body or ""):
        url = url.rstrip(".,);")
        res = to_embed(url)
        if not res:
            continue
        kind, embed = res
        if embed in seen:
            continue
        seen.add(embed)
        out.append({"url": url, "embed": embed, "kind": kind})
    return out


def get_bodies(msg):
    """Return (plain_text, had_html)."""
    plain, html = "", ""
    if msg.is_multipart():
        for part in msg.walk():
            if part.get_content_maintype() == "multipart":
                continue
            disp = str(part.get("Content-Disposition") or "")
            if "attachment" in disp.lower():
                continue
            ctype = part.get_content_type()
            if ctype == "text/plain":
                plain += part_text(part)
            elif ctype == "text/html":
                html += part_text(part)
    else:
        if msg.get_content_type() == "text/html":
            html = part_text(msg)
        else:
            plain = part_text(msg)
    if not plain and html:
        plain = re.sub(r"<[^>]+>", " ", html)
        plain = re.sub(r"\s+\n", "\n", plain)
    return plain.strip(), bool(html)


def part_text(part):
    try:
        payload = part.get_payload(decode=True)
        if payload is None:
            return ""
        charset = part.get_content_charset() or "utf-8"
        return payload.decode(charset, errors="replace")
    except Exception:
        return ""


def iter_attachments(msg):
    for part in msg.walk():
        if part.get_content_maintype() == "multipart":
            continue
        disp = str(part.get("Content-Disposition") or "")
        filename = part.get_filename()
        if "attachment" in disp.lower() or filename:
            if not filename:
                continue
            filename = decode(filename)
            # skip tiny inline images / signatures
            payload = part.get_payload(decode=True)
            if payload is None:
                continue
            yield filename, payload


# --------------------------------------------------------------- main -------
def main():
    load_dotenv()
    user = os.environ.get("IMAP_USER")
    password = (os.environ.get("IMAP_PASS") or "").replace(" ", "")
    host = os.environ.get("IMAP_HOST", "imap.gmail.com")
    mailbox = os.environ.get("IMAP_MAILBOX", "[Gmail]/All Mail")
    if not user or not password:
        sys.exit("ERROR: set IMAP_USER and IMAP_PASS in .env first.")

    out_root = "submissions"
    web_dir = "web"
    web_data = os.path.join(web_dir, "data.json")
    full = "--full" in sys.argv  # force a clean, complete re-download

    # Incremental by default: keep existing files + manifest, only pull new mail.
    existing = []
    if not full and os.path.exists(web_data):
        try:
            existing = json.load(open(web_data, encoding="utf-8")).get("submissions", [])
        except Exception:
            existing = []
    existing_sids = {s["id"] for s in existing}
    latest_ts = max((s.get("ts", 0) for s in existing), default=0)

    if full and os.path.isdir(out_root):
        shutil.rmtree(out_root)
    os.makedirs(out_root, exist_ok=True)
    os.makedirs(web_dir, exist_ok=True)

    # Gmail rejects logins when too many IMAP connections are open at once, so
    # retry a couple of times before giving up.
    M = None
    for attempt in range(1, 4):
        try:
            print(f"Connecting to {host} as {user} (attempt {attempt}) ...")
            M = imaplib.IMAP4_SSL(host)
            M.login(user, password)
            break
        except Exception as e:
            try:
                M.logout()
            except Exception:
                pass
            M = None
            if attempt == 3:
                sys.exit(f"ERROR: IMAP connect/login failed after 3 tries: {e}")
            print(f"  login failed ({e}); retrying in {attempt * 3}s ...")
            time.sleep(attempt * 3)
    # imaplib doesn't quote mailbox names; "[Gmail]/All Mail" has a space.
    try:
        typ, data = M.select('"%s"' % mailbox.strip('"'), readonly=True)
    except imaplib.IMAP4.error:
        typ = "NO"
    if typ != "OK":
        mailbox = "INBOX"
        M.select(mailbox, readonly=True)
    # Narrow server-side to new mail when doing an incremental fetch. IMAP SINCE
    # is day-granular, so back up one day and de-dup by stable id below.
    if existing and latest_ts > 0:
        since = datetime.datetime.fromtimestamp(latest_ts) - datetime.timedelta(days=1)
        typ, ids = M.search(None, "SINCE", since.strftime("%d-%b-%Y"))
        mode = f"incremental since {since:%Y-%m-%d}"
    else:
        typ, ids = M.search(None, "ALL")
        mode = "full"
    id_list = ids[0].split() if ids and ids[0] else []
    print(f"Scanning {len(id_list)} messages in {mailbox!r} ({mode}) ...\n")

    submissions = []
    skipped = already = 0
    for num in id_list:
        # Cheap header peek first to compute the stable id and skip seen mail.
        typ, hdr_data = M.fetch(
            num, "(BODY.PEEK[HEADER.FIELDS (MESSAGE-ID DATE FROM SUBJECT)])")
        hraw = next((p[1] for p in hdr_data if isinstance(p, tuple)), b"")
        hmsg = email.message_from_bytes(hraw)
        name, addr = parseaddr(hmsg.get("From", ""))
        student = match_student(name, addr)
        if not student:
            skipped += 1
            continue
        subject = decode(hmsg.get("Subject", "")) or "(no subject)"
        msgid = (hmsg.get("Message-ID") or "").strip()
        basis = msgid or f"{addr}|{hmsg.get('Date','')}|{subject}"
        sid = hashlib.sha1(basis.encode("utf-8", "replace")).hexdigest()[:16]
        if sid in existing_sids:
            already += 1
            continue

        # New message -> download the full body + attachments.
        typ, msg_data = M.fetch(num, "(RFC822)")
        raw = next((p[1] for p in msg_data if isinstance(p, tuple)), b"")
        if not raw:
            continue
        msg = email.message_from_bytes(raw)
        plain, _ = get_bodies(msg)
        links = extract_links(plain)
        try:
            dt = parsedate_to_datetime(msg.get("Date", ""))
            iso = dt.isoformat() if dt else ""
            ts = dt.timestamp() if dt else 0
        except Exception:
            iso, ts = "", 0
        assignment = classify(subject, plain, iso)

        dest = os.path.join(out_root, slug(assignment), slug(student))
        files = []
        atts = list(iter_attachments(msg))
        if atts:
            os.makedirs(dest, exist_ok=True)
        for filename, payload in atts:
            safe = slug(os.path.splitext(filename)[0]) + os.path.splitext(filename)[1].lower()
            path = os.path.join(dest, safe)
            n = 1
            while os.path.exists(path):
                base, ext = os.path.splitext(safe)
                path = os.path.join(dest, f"{base}_{n}{ext}")
                n += 1
            with open(path, "wb") as f:
                f.write(payload)
            files.append({
                "filename": filename,
                "path": os.path.relpath(path, web_dir).replace(os.sep, "/"),
                "ext": os.path.splitext(filename)[1].lower().lstrip("."),
                "size": len(payload),
            })

        # save inline body if it carries real content and there were no files
        body_snip = plain.strip()
        if body_snip and (not files or len(body_snip) > 400):
            os.makedirs(dest, exist_ok=True)
            bpath = os.path.join(dest, "email_body.txt")
            n = 1
            while os.path.exists(bpath):
                bpath = os.path.join(dest, f"email_body_{n}.txt")
                n += 1
            with open(bpath, "w", encoding="utf-8") as f:
                f.write(f"From: {name} <{addr}>\nDate: {iso}\nSubject: {subject}\n\n{plain}")
            files.append({
                "filename": "email_body.txt",
                "path": os.path.relpath(bpath, web_dir).replace(os.sep, "/"),
                "ext": "txt",
                "size": len(body_snip),
            })

        submissions.append({
            "id": sid,
            "student": student,
            "email": addr,
            "subject": subject,
            "date": iso,
            "ts": ts,
            "assignment": assignment,
            "files": files,
            "links": links,
            "snippet": body_snip[:280],
            "hasAttachment": bool(atts),
        })
        print(f"  [{assignment[:28]:<28}] {student[:24]:<24} {subject[:40]}")

    M.logout()

    new_count = len(submissions)
    # Merge: keep existing records, append only genuinely new ones.
    merged = existing + [s for s in submissions if s["id"] not in existing_sids]
    merged.sort(key=lambda s: s["ts"], reverse=True)
    manifest = {
        "generatedAt": datetime.datetime.now().astimezone().isoformat(),
        "account": user,
        "roster": ROSTER,
        "submissions": merged,
    }
    with open(web_data, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)

    # summary
    assignments = {}
    for s in merged:
        assignments.setdefault(s["assignment"], set()).add(s["student"])
    print("\n" + "=" * 60)
    print(f"{new_count} new submission(s); {already} already had, {skipped} non-student. "
          f"Total now {len(merged)}.")
    print("\nBy assignment (unique students):")
    for a, studs in sorted(assignments.items(), key=lambda x: -len(x[1])):
        print(f"  {len(studs):>3}  {a}")
    submitted = {s['student'] for s in merged}
    missing = [r for r in ROSTER if r not in submitted]
    print(f"\nRoster: {len(submitted)}/{len(ROSTER)} have submitted something.")
    if missing:
        print("Never submitted:", ", ".join(missing))
    print(f"\nWrote {web_data} and files under {out_root}/")


if __name__ == "__main__":
    main()
