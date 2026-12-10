#!/usr/bin/env bash
# Screenshot a design prototype at desktop (1280x800) and mobile (390x844) size with headless Chrome.
# No npm needed, so it works before ticket #1 has set up Playwright.
#
#   scripts/design-shots.sh <prototype.html> <name> [state]
#
# Writes docs/design/screens/<name>-desktop.png and <name>-mobile.png. If <state> is given, it is passed
# as the URL hash (prototype.html#<state>), so one prototype file can render several states
# (e.g. empty, error, populated) and each state gets its own pair of screenshots.
set -euo pipefail

[[ $# -ge 2 ]] || { echo "usage: $0 <prototype.html> <name> [state]" >&2; exit 1; }
file=$1; name=$2; state=${3:-}
[[ -f "$file" ]] || { echo "no such file: $file" >&2; exit 1; }

find_chrome() {
  [[ -n "${CHROME_PATH:-}" && -x "$CHROME_PATH" ]] && { echo "$CHROME_PATH"; return; }
  for c in google-chrome chromium chromium-browser chrome; do
    command -v "$c" >/dev/null 2>&1 && { command -v "$c"; return; }
  done
  ls -d "$HOME"/.cache/ms-playwright/chromium-*/chrome-linux*/chrome 2>/dev/null | sort -V | tail -1
}
chrome=$(find_chrome)
[[ -n "$chrome" ]] || { echo "no Chrome found (set CHROME_PATH)" >&2; exit 1; }

out=docs/design/screens
mkdir -p "$out"
url="file://$(cd "$(dirname "$file")" && pwd)/$(basename "$file")${state:+#$state}"

shot() { # suffix width height
  "$chrome" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
    --virtual-time-budget=3000 --window-size="$2,$3" \
    --screenshot="$out/$name-$1.png" "$url" >/dev/null 2>&1
  [[ -s "$out/$name-$1.png" ]] || { echo "screenshot failed: $name-$1" >&2; exit 1; }
  echo "$out/$name-$1.png"
}
shot desktop 1280 800
shot mobile 390 844
