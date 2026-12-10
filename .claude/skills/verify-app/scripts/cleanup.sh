#!/usr/bin/env bash
# Stop only the preview this skill started (by saved PID, and its child processes). Evidence is kept.
cd "$(git rev-parse --show-toplevel)"
PID_FILE=.agent/verify-app.pid
[ -f "$PID_FILE" ] || { echo "nothing to stop"; exit 0; }
pid=$(cat "$PID_FILE")
pkill -P "$pid" 2>/dev/null || true
kill "$pid" 2>/dev/null || true
rm -f "$PID_FILE"
echo "stopped $pid"
