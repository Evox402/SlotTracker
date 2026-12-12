#!/usr/bin/env bash
# Stop hook: while /implement is working on a ticket (.agent/current exists), the session may only end
# with green gates. Exit 2 sends Claude back to fix; the second stop attempt is let through
# (stop_hook_active) so a gate that can't be fixed ends in a needs-human PR instead of a loop.
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -f .agent/current ] && [ -f package.json ] || exit 0
input=$(cat)
echo "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true' && exit 0

# A background reviewer may be running the same gates right now (same preview port, same build output).
# Running them in parallel gives false failures, so skip this time: the main session resumes when the
# reviewer reports, and the hook runs again when it stops after that.
busy() {
  local root pid cwd
  root=$(pwd -P)
  for pid in $(pgrep -f 'playwright test|vite build|vitest run' 2>/dev/null); do
    if [ -r "/proc/$pid/cwd" ]; then
      cwd=$(readlink "/proc/$pid/cwd" 2>/dev/null) || continue
      case "$cwd" in "$root"|"$root"/*) return 0 ;; esac
    else
      return 0 # no /proc (macOS): any match counts
    fi
  done
  return 1
}
if busy; then
  echo "$(date '+%F %T') skipped: another gate run (reviewer?) is active in this project" >.agent/gates-skipped.log
  exit 0
fi

if ! err=$(bash scripts/gates.sh 2>&1 >/dev/null); then
  {
    echo "Gate failed (ticket #$(cat .agent/current)): $err" | head -n 30
    echo "Fix it before finishing. If it can't be fixed, ship the PR with needs-human and remove .agent/current."
  } >&2
  exit 2
fi
exit 0
