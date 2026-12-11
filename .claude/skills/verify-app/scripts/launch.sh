#!/usr/bin/env bash
# Build the production bundle and serve it on :4173 in the background. Saves the PID to .agent/preview.pid.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
mkdir -p .agent
npm run build >/dev/null
nohup node node_modules/vite/bin/vite.js preview --port 4173 --strictPort >.agent/preview.log 2>&1 &
echo $! >.agent/preview.pid
for _ in $(seq 1 40); do
  curl -fs -o /dev/null http://localhost:4173/SlotTracker/ && { echo "preview up (pid $(cat .agent/preview.pid))"; exit 0; }
  sleep 0.5
done
echo "preview did not start; see .agent/preview.log" >&2
exit 1
