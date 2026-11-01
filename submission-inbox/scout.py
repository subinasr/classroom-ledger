#!/usr/bin/env python3
"""Scout an IMAP mailbox: connect and print a summary of recent messages.

Reads credentials from the environment so nothing lands in the transcript:
    IMAP_USER   e.g. subina.sharma@kcm.edu.np
    IMAP_PASS   16-char Google App Password
    IMAP_HOST   optional, defaults to imap.gmail.com
    IMAP_MAILBOX optional, defaults to "[Gmail]/All Mail"
    SCOUT_LIMIT  optional, how many recent messages to summarize (default 40)

No downloading happens here — this is read-only reconnaissance so we can see
how submissions are structured before deciding on a folder layout.
"""
import email
import imaplib
import os
import sys
from email.header import decode_header, make_header
from email.utils import parseaddr, parsedate_to_datetime


def load_dotenv(path=".env"):
    """Minimal .env loader (no external deps). Does not override existing env vars."""
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, val = line.partition("=")
            key, val = key.strip(), val.strip().strip('"').strip("'")
            os.environ.setdefault(key, val)


def decode(value):
    if not value:
        return ""
    try:
        return str(make_header(decode_header(value)))
    except Exception:
        return value


def main():
    load_dotenv()
    user = os.environ.get("IMAP_USER")
    password = (os.environ.get("IMAP_PASS") or "").replace(" ", "")
    host = os.environ.get("IMAP_HOST", "imap.gmail.com")
    mailbox = os.environ.get("IMAP_MAILBOX", "[Gmail]/All Mail")
    limit = int(os.environ.get("SCOUT_LIMIT", "40"))

    if not user or not password:
        sys.exit("ERROR: set IMAP_USER and IMAP_PASS environment variables first.")

    print(f"Connecting to {host} as {user} ...")
    M = imaplib.IMAP4_SSL(host)
    M.login(user, password)
    print("Login OK.\n")

    print("Available mailboxes:")
    typ, boxes = M.list()
    for b in boxes or []:
        print("   ", b.decode(errors="replace"))
    print()

    typ, data = M.select(mailbox, readonly=True)
    if typ != "OK":
        # Fall back to INBOX if the Gmail all-mail folder name differs
        print(f"Could not select {mailbox!r}; falling back to INBOX.")
        mailbox = "INBOX"
        typ, data = M.select(mailbox, readonly=True)
    total = int(data[0]) if data and data[0] else 0
    print(f"Selected {mailbox!r}: {total} messages total.\n")

    typ, ids = M.search(None, "ALL")
    id_list = ids[0].split() if ids and ids[0] else []
    recent = id_list[-limit:][::-1]
    print(f"Showing the {len(recent)} most recent messages:\n")
    print(f"{'DATE':<26} {'ATT':<4} {'FROM':<34} SUBJECT")
    print("-" * 110)

    senders = {}
    for num in recent:
        typ, msg_data = M.fetch(num, "(RFC822.HEADER BODYSTRUCTURE)")
        raw = b""
        has_att = "?"
        for part in msg_data:
            if isinstance(part, tuple):
                raw = part[1]
            if isinstance(part, bytes) and b"attachment" in part.lower():
                has_att = "Y"
        if has_att == "?":
            has_att = "-"
        msg = email.message_from_bytes(raw)
        name, addr = parseaddr(msg.get("From", ""))
        subject = decode(msg.get("Subject", ""))
        try:
            dt = parsedate_to_datetime(msg.get("Date", ""))
            date_str = dt.strftime("%Y-%m-%d %H:%M %Z") if dt else msg.get("Date", "")
        except Exception:
            date_str = msg.get("Date", "")
        senders[addr] = senders.get(addr, 0) + 1
        from_disp = (decode(name) or addr)[:33]
        print(f"{date_str:<26} {has_att:<4} {from_disp:<34} {subject[:60]}")

    print("\nTop senders in this sample:")
    for addr, n in sorted(senders.items(), key=lambda x: -x[1]):
        print(f"  {n:>3}  {addr}")

    M.logout()


if __name__ == "__main__":
    main()
