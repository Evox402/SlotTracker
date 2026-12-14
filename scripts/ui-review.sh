#!/usr/bin/env bash
# ui-review.sh: the user's visual comments on the running app, for `/design review` in a terminal.
#   tool                     agentation (it's in package.json) or playwright (everything else)
#   check                    is everything there for that tool? One line per item, with the fix. Exit 1 if something is missing
#   shot <url> <file.png> [WxH]   screenshot of the running app (default 390x844)
# Playwright only:
#   start <url> [url…]       opens each URL as a tab at $VIEWPORT (default 390x844) and prints the link of the review page
#   wait                     blocks until the user submits; prints the comments and the files with the marks
#   stop                     closes the review page and its browser
# One review at a time per computer. Port of the review page: $REVIEW_PORT (default 5300). Files: .agent/ui-review/.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
PW=@playwright/cli@0.1.26   # through npx, so projects don't depend on it
D=.agent/ui-review; PORT=${REVIEW_PORT:-5300}; S=review-$(pwd | cksum | cut -d' ' -f1)
export PLAYWRIGHT_MCP_OUTPUT_DIR=$PWD/$D
die() { echo "ui-review: $*" >&2; exit 1; }
pw() { local s=$1; shift; npx -y "$PW" -s="$s" "$@"; }
remote() { [[ ${CLAUDE_CODE_REMOTE:-} == true ]]; }
answers() { curl -s -o /dev/null --max-time 5 "$1"; }
# dep NAME: is it in package.json?  major NAME: installed major version, empty if not installed
dep() { node -e 'const p=JSON.parse(require("fs").readFileSync("package.json"));process.exit({...p.dependencies,...p.devDependencies}[process.argv[1]]?0:1)' "$1" 2>/dev/null; }
major() { node -p 'JSON.parse(require("fs").readFileSync(`node_modules/${process.argv[1]}/package.json`)).version.split(".")[0]' "$1" 2>/dev/null || true; }
# Without the page, Playwright CLI would open a hidden one of its own, which then blocks the next start.
need_page() { PORT=$(cat "$D/port" 2>/dev/null || echo "$PORT"); answers "http://localhost:$PORT" || die "the review page is gone: run start again"; }
tool() { if dep agentation; then echo agentation; else echo playwright; fi; }

cmd_check() {
  local bad=0 t react out
  ok() { echo "ok       $1"; }
  no() { echo "MISSING  $1"; echo "         fix: $2"; bad=1; }
  command -v node >/dev/null && command -v npx >/dev/null || { no "Node.js with npm" "install Node.js 20 or newer"; exit 1; }
  [[ -f package.json ]] || { no "package.json" "the app has to exist first (first /implement ticket)"; exit 1; }
  t=$(tool); ok "tool: $t"
  if [[ -d node_modules ]]; then ok "dependencies installed"; else no "node_modules" "npm install"; fi
  if [[ $t == agentation ]]; then
    react=$(major react)
    if [[ ${react:-0} -ge 18 && -n $(major react-dom) ]]; then ok "React $react"
    else no "React 18+ with react-dom (Agentation needs it)" "npm uninstall agentation; the review then uses Playwright"; fi
    if [[ -n $(major agentation) ]]; then ok "agentation installed"; else no "agentation isn't installed" "npm install"; fi
    if git grep -qE --untracked "(from|import\(|require\()[[:space:]]*['\"]agentation['\"]" -- '*.tsx' '*.jsx' '*.ts' '*.js' '*.mjs'; then ok "toolbar is in the app"
    else no "the toolbar isn't in the app" "add it as in .claude/skills/design/references/review-setup.md"; fi
    out=$(grep -rliE 'agentation' dist build out .next/static 2>/dev/null | head -n1 || true)
    if [[ -n $out ]]; then no "the production build contains Agentation ($out)" "load it in the dev server only (review-setup.md), then build again"
    else ok "not in the production build"; fi
  fi
  if remote; then echo "note     cloud session: /design review uses an artifact here, not this tool"
  elif out=$(pw "$S-check" open --browser=chromium about:blank 2>&1); then pw "$S-check" close >/dev/null 2>&1 || true; ok "Playwright CLI and its browser"
  else no "Playwright CLI can't open a browser: $(grep -v '^$' <<<"$out" | head -n2 | tr '\n' ' ')" "npx -y $PW install-browser chromium"; fi
  if [[ $bad == 0 ]]; then echo "ready"; else exit 1; fi
}

cmd_shot() {
  [[ $# -ge 2 ]] || die "usage: shot <url> <file.png> [WxH]"
  local size=${3:-390x844} s=$S-shot file=$2; [[ $file == /* ]] || file=$PWD/$file
  answers "$1" || die "$1 doesn't answer: start the dev server first"
  mkdir -p "$(dirname "$file")"
  pw "$s" open --browser=chromium about:blank >/dev/null; trap 'pw "$S-shot" close >/dev/null 2>&1 || true' EXIT
  pw "$s" resize "${size%x*}" "${size#*x}" >/dev/null
  pw "$s" goto "$1" >/dev/null; sleep 1
  pw "$s" screenshot --filename="$file" >/dev/null
  [[ -s $file ]] || die "no screenshot"; echo "$file"
}

cmd_stop() {
  pw "$S" close >/dev/null 2>&1 || true
  if [[ -f $D/pid ]]; then
    local p; p=$(cat "$D/pid"); rm -f "$D/pid"
    kill -- "-$p" 2>/dev/null || true # its own process group, see start
    # A pending wait for comments opens a hidden page when ours closes. It can't be another project's: ours was the only one.
    sleep 1; npx -y "$PW" show --kill >/dev/null 2>&1 || true
  fi
}

cmd_start() {
  [[ $# -ge 1 ]] || die "usage: start <url> [url…]"
  ! remote || die "cloud session: you couldn't open the review page. Use the artifact route (.claude/skills/design/references/review.md)"
  answers "$1" || die "$1 doesn't answer: start the dev server first"
  cmd_stop; sleep 0.5
  ! answers "http://localhost:$PORT" || die "port $PORT is in use: set REVIEW_PORT to another one"
  mkdir -p "$D"
  local size=${VIEWPORT:-390x844} url first=1
  for url in "$@"; do
    # Without --idle-timeout=0 the browser closes after an hour, with the user's unsent marks.
    if [[ $first == 1 ]]; then pw "$S" open --browser=chromium --idle-timeout=0 "$url" >/dev/null; first=0; else pw "$S" tab-new "$url" >/dev/null; fi
    pw "$S" resize "${size%x*}" "${size#*x}" >/dev/null
  done
  echo "$PORT" >"$D/port"
  set -m; nohup npx -y "$PW" -s="$S" show --port="$PORT" >"$D/server.log" 2>&1 </dev/null & echo $! >"$D/pid"; set +m
  local other
  for _ in $(seq 30); do
    answers "http://localhost:$PORT" && { echo "Review page: http://localhost:$PORT"; return; }
    # Playwright CLI has one review page per user, whatever the port.
    other=$(sed -n 's/^Dashboard is running pid=//p' "$D/server.log")
    if [[ -n $other ]]; then
      cmd_stop; die "another review is open (process $other, in $(readlink "/proc/$other/cwd" 2>/dev/null || echo "another project")): run scripts/ui-review.sh stop there first. If that doesn't help: kill $other"
    fi
    sleep 0.5
  done
  cat "$D/server.log" >&2; cmd_stop; die "the review page didn't start"
}

c=${1:-help}; shift || true
case $c in
  tool) tool ;;
  check) cmd_check ;;
  shot) cmd_shot "$@" ;;
  start) cmd_start "$@" ;;
  wait) need_page; pw "$S" show --annotate ;;
  stop) cmd_stop; echo stopped ;;
  *) sed -n '2,11p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; [[ $c == help ]] ;;
esac
