#!/usr/bin/env bash
# Stop hook: while /implement is working on a ticket (.agent/current exists), the session may only end
# with green gates. Exit 2 sends Claude back to fix; the second stop attempt is let through
# (stop_hook_active) so a gate that can't be fixed ends in a needs-human PR instead of a loop.
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -f .agent/current ] && [ -f package.json ] || exit 0
input=$(cat)
echo "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true' && exit 0

log=.agent/gates.log
for gate in check build test:e2e; do
  if ! npm run --silent "$gate" >"$log" 2>&1; then
    {
      echo "Gate failed: npm run $gate (ticket #$(cat .agent/current)). Last lines:"
      tail -n 25 "$log"
      echo "Fix it before finishing. If it can't be fixed, ship the PR with needs-human and remove .agent/current."
    } >&2
    exit 2
  fi
done
exit 0
