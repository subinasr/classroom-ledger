#!/usr/bin/env bash
# Serve the project over HTTP so the app's iframes and data.json fetch work.
# (Opening index.html directly with file:// will NOT work.)
set -e
cd "$(dirname "$0")"
PORT="${1:-8000}"
URL="http://localhost:${PORT}/web/"
echo "Serving on ${URL}"
echo "Press Ctrl+C to stop."
( sleep 1; command -v xdg-open >/dev/null && xdg-open "$URL" >/dev/null 2>&1 || true ) &
exec python3 server.py "$PORT"
