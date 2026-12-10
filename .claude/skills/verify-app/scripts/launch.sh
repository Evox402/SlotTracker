#!/usr/bin/env bash
# Build and serve the production build on :4173 in the background. Writes the PID to .agent/verify-app.pid.
# Usage: .claude/skills/verify-app/scripts/launch.sh
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
mkdir -p .agent
npm run build >/dev/null
# setsid: own process group, so cleanup.sh can stop npm and the vite child it spawns together.
setsid nohup npm run preview >.agent/verify-app.log 2>&1 &
echo $! >.agent/verify-app.pid
for _ in $(seq 1 40); do
  if [ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:4173/SlotTracker/)" = 200 ]; then
    echo "ready (pid $(cat .agent/verify-app.pid))"; exit 0
  fi
  sleep 0.5
done
echo "preview did not become ready; see .agent/verify-app.log" >&2
exit 1
