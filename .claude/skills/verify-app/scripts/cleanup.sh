#!/usr/bin/env bash
# Stop only the preview server this skill started (by PID). Evidence is kept.
cd "$(git rev-parse --show-toplevel)"
if [ -f .agent/preview.pid ]; then
  kill "$(cat .agent/preview.pid)" 2>/dev/null || true
  rm -f .agent/preview.pid
fi
echo "preview stopped"
