#!/usr/bin/env bash
# Serves the game on http://127.0.0.1:8940 with caching disabled (Chrome refuses ES modules over file://, and would otherwise cache old modules and voice clips).
cd "$(dirname "$0")"
PORT="${PORT:-8940}"
(sleep 1; open "http://127.0.0.1:$PORT/") &
exec node tools/serve.mjs "$PORT"
