#!/usr/bin/env bash
# mutate.sh <file> <search> <replace> <test command…>
# Proves that a test can fail: replaces <search> (must occur exactly once in <file>) with <replace>, runs the test
# command, restores the file and appends the result to .agent/<N>/mutations.md:
#   KILLED   = the test failed with the mutation (good: it guards that behaviour)
#   SURVIVED = the tests still passed (the behaviour is untested: add or fix a test, then run it again)
#   INVALID  = the run broke before a test could fail (build or syntax error): proves nothing, isn't logged.
# The test command must pass without the mutation first, so a broken suite can't count as a kill.
# Example: scripts/mutate.sh src/domain/rules.ts 'left - 1' 'left' npx vitest run src/domain/rules.test.ts
set -u
[[ $# -ge 4 ]] || { echo "usage: mutate.sh <file> <search> <replace> <test command...>" >&2; exit 2; }
f=$1 s=$2 rep=$3; shift 3
n=$(cat .agent/current 2>/dev/null) || { echo "mutate: no .agent/current (run it during /implement)" >&2; exit 2; }
[[ -f $f ]] || { echo "mutate: no file $f" >&2; exit 2; }
out=".agent/$n/mutations.md"; log=".agent/$n/mutation.log"; mkdir -p ".agent/$n"
"$@" >"$log" 2>&1 || { echo "mutate: the test command fails without the mutation; fix that first (see $log)" >&2; exit 2; }
bak=$(mktemp); cp "$f" "$bak"; trap 'cp "$bak" "$f"; rm -f "$bak"' EXIT
node -e 'const fs=require("fs");const [f,s,r]=process.argv.slice(1);const t=fs.readFileSync(f,"utf8");
const i=t.indexOf(s);if(i<0)process.exit(3);if(t.indexOf(s,i+1)>=0)process.exit(4);
fs.writeFileSync(f,t.slice(0,i)+r+t.slice(i+s.length))' "$f" "$s" "$rep"
case $? in 0) ;; 3) echo "mutate: search text not found in $f" >&2; exit 2;; *) echo "mutate: search text occurs more than once in $f; make it unique" >&2; exit 2;; esac
# A kill needs a test that ran and failed: "1 failed" from the runner, not just a non-zero exit. Vitest's
# "Test Files 1 failed" also appears for a file that doesn't compile, so that line doesn't count.
failed_test() { sed -E 's/\x1b\[[0-9;]*m//g' "$log" | grep -v 'Test Files' | grep -qE '(^|[^0-9])[1-9][0-9]* failed|^# fail [1-9]'; }
if "$@" >"$log" 2>&1; then r=SURVIVED; elif failed_test; then r=KILLED
else
  { echo "mutate: INVALID, no test ran and failed (build or syntax error?). Use a mutation that still builds. Last lines of $log:"; tail -n 8 "$log"; } >&2
  exit 2
fi
line="- $r · \`$f\` · \`$s\` → \`$rep\` · \`$*\`"
echo "$line" >> "$out"; echo "$line"
[[ $r == KILLED ]]
