#!/usr/bin/env bash
# Screenshot a self-contained HTML design prototype with headless Chrome, at the project's viewports.
# No npm needed, so it works before ticket #1 has set up Playwright. (Canvas designs are rendered with the
# artifact-emulator skill or exported as PNG instead: they need the canvas runtime.)
#
#   VIEWPORTS="mobile desktop" scripts/design-shots.sh <prototype.html> <screen> [state]
#
# VIEWPORTS: the project's viewports from docs/DESIGN.md (mobile = 390x844, desktop = 1280x800);
# default "mobile desktop". Writes docs/design/screens/<screen>[-<state>]-<viewport>.png. <state> is
# passed as the URL hash (prototype.html#<state>), so one file can render several states.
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

base=$name${state:+-$state}
shot() { # viewport width height
  "$chrome" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
    --virtual-time-budget=3000 --window-size="$2,$3" \
    --screenshot="$out/$base-$1.png" "$url" >/dev/null 2>&1
  [[ -s "$out/$base-$1.png" ]] || { echo "screenshot failed: $base-$1" >&2; exit 1; }
  echo "$out/$base-$1.png"
}
for v in ${VIEWPORTS:-mobile desktop}; do
  case $v in
    mobile)  shot mobile 390 844 ;;
    desktop) shot desktop 1280 800 ;;
    *) echo "unknown viewport: $v (mobile|desktop)" >&2; exit 1 ;;
  esac
done
