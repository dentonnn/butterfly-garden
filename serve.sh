#!/usr/bin/env bash
# Serves the game on http://127.0.0.1:8940 (Chrome refuses ES modules over file://).
cd "$(dirname "$0")"
PORT="${PORT:-8940}"
(sleep 1; open "http://127.0.0.1:$PORT/") &
exec python3 -m http.server "$PORT" --bind 127.0.0.1
