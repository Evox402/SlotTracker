#!/usr/bin/env bash
# Runs the gates in order (npm run check, build, test:e2e) and records the result in .agent/gates.txt:
#   <sha> <clean|dirty> <time> check=ok build=ok test:e2e=ok (<last test summary>)
# Stops at the first failure (exit 1, its log tail on stderr). Logs: .agent/gates-<gate>.log.
# Used by /implement (step 4) and by the Stop hook; the reviewer reads gates.txt instead of re-running everything.
set -u
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 1
mkdir -p .agent
sha=$(git rev-parse --short HEAD 2>/dev/null || echo none)
state=clean; [[ -n $(git status --porcelain --untracked-files=no 2>/dev/null) ]] && state=dirty
res="" summary=""
for g in check build test:e2e; do
  log=".agent/gates-${g/:/-}.log"
  if npm run --silent "$g" >"$log" 2>&1; then
    res+=" $g=ok"
    s=$(grep -E '^[[:space:]]*(Tests[[:space:]]+[0-9]+ passed|[0-9]+ passed)' "$log" | tail -n1 | xargs)
    [[ -n $s ]] && summary+="${summary:+; }$g: $s"
  else
    echo "$sha $state $(date -Iseconds)$res $g=FAILED" > .agent/gates.txt
    { echo "gate failed: npm run $g. Last lines of $log:"; tail -n 25 "$log"; } >&2
    exit 1
  fi
done
echo "$sha $state $(date -Iseconds)$res${summary:+ ($summary)}" | tee .agent/gates.txt
