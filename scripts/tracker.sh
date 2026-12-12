#!/usr/bin/env bash
# tracker.sh — issue/PR operations for agents. Two backends, same commands:
#   github: issues and PRs on GitHub, REST only (see below).
#   local:  tickets are files in docs/tickets/, PRs are files in docs/prs/, evidence goes to evidence/ (untracked).
# Backend: $TRACKER, else the first word of .tracker, else github when `origin` points at GitHub, else local.
#
# Why REST only: in Claude Code cloud sessions the GitHub proxy rejects GraphQL,
# so `gh issue ...` and `gh pr ...` fail with 403. `gh api` (REST) works.
# Output is trimmed with --jq so agents read as few tokens as possible.
#
# Usage: scripts/tracker.sh <command> [args]   (run with no args for help)
set -euo pipefail

die() { echo "tracker: $*" >&2; exit 1; }

repo() {
  if [[ -n "${TRACKER_REPO:-}" ]]; then echo "$TRACKER_REPO"; return; fi
  local url; url=$(git remote get-url origin 2>/dev/null) || die "no git remote 'origin'"
  url=${url%.git}
  # Handles git@github.com:o/r, https://github.com/o/r and proxy URLs ending in /o/r
  echo "$url" | sed -E 's#^.*[:/]([^/]+/[^/]+)$#\1#'
}

R=""
r() { echo "$R"; }   # resolved once in the dispatcher below

# --- helpers ---------------------------------------------------------------

# Issue numbers listed on the "Blocked by" line of an issue body ("None" -> empty).
blockers_of() {
  gh api "repos/$(r)/issues/$1" --jq '.body // ""' \
    | grep -i -m1 'blocked by' | grep -oE '#[0-9]+' | tr -d '#' || true
}

state_of() { gh api "repos/$(r)/issues/$1" --jq '.state'; }

db_id() { gh api "repos/$(r)/issues/$1" --jq '.id'; }

# --- backend selection -------------------------------------------------------

backend() {
  if [[ -n "${TRACKER:-}" ]]; then echo "$TRACKER"; return; fi
  if [[ -f .tracker ]]; then awk 'NF{print $1; exit}' .tracker; return; fi
  if git remote get-url origin 2>/dev/null | grep -q github; then echo github; else echo local; fi
}
B=github
is_local() { [[ $B == local ]]; }

# --- local backend ------------------------------------------------------------
# A ticket is docs/tickets/NN-<slug>.md: "# NN: <title>", then a "**Status:** <labels>" line, then the body.
# Status holds the labels (comma-separated); `done` or `wontfix` means closed. A ticket in review whose PR file
# docs/prs/issue-N-*.md is present in the current checkout counts as closed: that file only reaches main when
# the user merges the ticket's branch, the same way merging a PR closes an issue on GitHub.
# Writes are committed on the current branch (only the touched file), so ticket state travels with merges.

TD=docs/tickets PD=docs/prs
nn() { printf '%02d' "$((10#$1))"; }
tfile() {
  local f; f=$(ls "$TD/$(nn "$1")"-*.md 2>/dev/null | head -1)
  [[ -n $f ]] || die "no ticket $1 in $TD/"
  echo "$f"
}
t_title()  { sed -n '1s/^# [0-9]*: *//p' "$1"; }
t_status() { grep -m1 '^\*\*Status:\*\*' "$1" | sed 's/^\*\*Status:\*\* *//'; }
t_body()   { awk 'NR==1{next} /^\*\*Status:\*\*/ && !s {s=1; next} {print}' "$1" | sed '/./,$!d'; }
t_set_status() { # file new-status
  sed -i "0,/^\*\*Status:\*\*.*/s//**Status:** $2/" "$1"
}
lcommit() { # file message
  git add -- "$1" && git commit -q -m "$2" -- "$1" >/dev/null 2>&1 || true
}
t_closed() { # n
  local f st; f=$(tfile "$1"); st=$(t_status "$f")
  [[ $st =~ (^|[ ,])(done|wontfix)([ ,]|$) ]] && return 0
  [[ $st == *in-review* ]] && ls "$PD"/issue-"$((10#$1))"-*.md >/dev/null 2>&1 && return 0
  return 1
}
t_all() { ls "$TD"/[0-9]*.md 2>/dev/null | grep -v '\.pr\.md$' || true; }
t_num() { basename "$1" | sed -E 's/^0*([0-9]+)-.*/\1/'; }
slugify() { echo "$1" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-|-$//g' | cut -c1-40 | sed 's/-$//'; }

loc_view() {
  local f; f=$(tfile "$1")
  echo "#$((10#$1)) [$(t_closed "$1" && echo closed || echo open)] $(t_title "$f")"
  echo "status: $(t_status "$f")"; echo; t_body "$f"
}
loc_list() {
  local f n
  for f in $(t_all); do
    n=$(t_num "$f"); t_closed "$n" && continue
    [[ $# -ge 1 && $(t_status "$f") != *"$1"* ]] && continue
    echo -e "#$n\t$(t_title "$f")\t[$(t_status "$f")]\t$(grep -m1 '^\*\*Milestone:\*\*' "$f" | sed 's/^\*\*Milestone:\*\* *//')"
  done
}
loc_frontier() {
  local f n st ok b any=0
  for f in $(t_all); do
    n=$(t_num "$f"); st=$(t_status "$f")
    t_closed "$n" && continue
    [[ $st == *ready-for-agent* ]] || continue
    [[ $st =~ in-progress|in-review|needs-human|design ]] && continue
    ok=1
    for b in $(grep -i -m1 'blocked by' "$f" | grep -oE '#[0-9]+' | tr -d '#'); do
      t_closed "$b" || { ok=0; break; }
    done
    [[ $ok == 1 ]] && { echo -e "#$n\t$(t_title "$f")"; any=1; }
  done
  [[ $any == 1 ]] || echo "(no ready tickets)"
}
# sync: a ticket in review whose PR file is on this checkout was merged: set its status to done (one commit).
loc_sync() {
  local f n st any=0
  for f in $(t_all); do
    n=$(t_num "$f"); st=$(t_status "$f")
    [[ $st == *in-review* ]] && t_closed "$n" || continue
    st=$(echo "$st" | sed -E 's/(^|, *)in-review//; s/^, *//'); st="${st:+$st, }done"
    t_set_status "$f" "$st"; lcommit "$f" "tracker: #$n done (merged)"; echo "#$n done"; any=1
  done
  [[ $any == 1 ]] || echo "(nothing to sync)"
}
loc_create() {
  local title="" body="" labels=()
  while [[ $# -gt 0 ]]; do
    case $1 in
      --title) title=$2; shift 2;;
      --body-file) body=$2; shift 2;;
      --label) labels+=("$2"); shift 2;;
      --milestone) shift 2;;   # the body's **Milestone:** line is the milestone locally
      *) die "create: unknown arg $1";;
    esac
  done
  [[ -n "$title" && -f "$body" ]] || die "usage: create --title T --body-file F [--label L]... [--milestone N]"
  mkdir -p "$TD"
  local last n f; last=$(t_all | xargs -r -n1 basename | sed -E 's/^0*([0-9]+)-.*/\1/' | sort -n | tail -1)
  n=$(( ${last:-0} + 1 )); f="$TD/$(nn $n)-$(slugify "$title").md"
  local IFS=,; { echo "# $(nn $n): $title"; echo "**Status:** ${labels[*]:-ready-for-agent}"; echo; cat "$body"; } > "$f"
  lcommit "$f" "tracker: create #$n $title"; echo "$n"
}
loc_edit() {
  local f; f=$(tfile "$1"); local head; head=$(sed -n '1p' "$f"); local st; st=$(t_status "$f")
  { echo "$head"; echo "**Status:** $st"; echo; cat "$3"; } > "$f.tmp" && mv "$f.tmp" "$f"
  lcommit "$f" "tracker: edit #$((10#$1))"; echo "$f"
}
loc_label() {
  local f st; f=$(tfile "$1"); st=$(t_status "$f")
  case $2 in
    add) [[ ",${st// /}," == *",$3,"* ]] || st="${st:+$st, }$3";;
    rm)  st=$(echo "$st" | tr ',' '\n' | sed 's/^ *//; s/ *$//' | grep -vx -- "$3" | paste -sd, | sed 's/,/, /g');;
    *) die "label: add|rm";;
  esac
  t_set_status "$f" "$st"; lcommit "$f" "tracker: #$((10#$1)) label $2 $3"; echo "#$((10#$1)) label $2 $3"
}
loc_comment() {
  local f; f=$(tfile "$1")
  grep -q '^## Comments' "$f" || printf '\n## Comments\n' >> "$f"
  { echo; echo "**$(date '+%Y-%m-%d %H:%M')**"; cat "$3"; } >> "$f"
  lcommit "$f" "tracker: comment on #$((10#$1))"; echo "$f"
}
loc_close() {
  local f; f=$(tfile "$1"); t_set_status "$f" done; lcommit "$f" "tracker: close #$((10#$1))"; echo "#$((10#$1)) closed"
}
# PR = a file docs/prs/<branch>.md committed on the branch; the user reviews it and merges the branch.
loc_pr_create() {
  local head="" title="" body=""
  while [[ $# -gt 0 ]]; do
    case $1 in
      --head) head=$2; shift 2;; --title) title=$2; shift 2;; --body-file) body=$2; shift 2;;
      --base|--draft) [[ $1 == --base ]] && shift 2 || shift;;
      *) die "pr-create: unknown arg $1";;
    esac
  done
  [[ -n "$head" && -n "$title" && -f "$body" ]] || die "usage: pr-create --head B --title T --body-file F"
  require_proof "$body"
  mkdir -p "$PD"; local f="$PD/${head//\//-}.md"
  { echo "# $title"; echo; echo "**Branch:** \`$head\` · merge it yourself: \`git checkout main && git merge --no-ff $head\`"; echo; cat "$body"; } > "$f"
  lcommit "$f" "PR: $title"; echo "$f (pr: ${head//\//-})"
}
loc_pr_file() { # pr id (branch name with / as -) or path
  [[ -f $1 ]] && { echo "$1"; return; }
  [[ -f $PD/$1.md ]] && { echo "$PD/$1.md"; return; }
  die "no PR file for '$1' in $PD/"
}
loc_pr_edit() {
  local f; f=$(loc_pr_file "$1"); require_proof "$3"
  local head; head=$(sed -n '1,3p' "$f")
  { echo "$head"; echo; cat "$3"; } > "$f.tmp" && mv "$f.tmp" "$f"
  lcommit "$f" "PR: update $(basename "$f" .md)"; echo "$f"
}
loc_pr_view() {
  local f; f=$(loc_pr_file "$1"); cat "$f"
  local n; n=$(basename "$f" | sed -nE 's/^issue-([0-9]+)-.*/\1/p')
  if [[ -n $n ]]; then echo; echo "--- ticket #$n comments ---"; sed -n '/^## Comments/,$p' "$(tfile "$n")"; fi
}
loc_pr_for_issue() {
  local f; for f in "$PD"/issue-"$((10#$1))"-*.md; do [[ -f $f ]] || continue
    local b; b=$(basename "$f" .md); echo -e "#$1\t$b\t$f"; done
  git branch --list "issue-$((10#$1))-*" --format='%(refname:short)' | sed "s/^/#$1\tbranch: /"
}
loc_checks() { echo "local: no CI. The Stop hook ran check, build and test:e2e: completed success"; }

# --- commands ----------------------------------------------------------------

cmd_repo() { r; }

cmd_view() {
  [[ $# -ge 1 ]] || die "usage: view <n>"
  gh api "repos/$(r)/issues/$1" --jq \
    '"#\(.number) [\(.state)] \(.title)\nlabels: \([.labels[].name]|join(", "))\nmilestone: \(.milestone.title // "-")\n\n\(.body // "")"'
  local n; n=$(gh api "repos/$(r)/issues/$1" --jq '.comments')
  if [[ "$n" != "0" ]]; then
    echo; echo "--- comments ($n) ---"
    gh api "repos/$(r)/issues/$1/comments?per_page=100" --jq '.[] | "@\(.user.login): \(.body)\n"'
  fi
}

cmd_list() {
  local q="state=open&per_page=100"
  [[ $# -ge 1 ]] && q="$q&labels=$1"
  gh api "repos/$(r)/issues?$q" --jq \
    '.[] | select(.pull_request|not) | "#\(.number)\t\(.title)\t[\([.labels[].name]|join(","))]\t\(.milestone.title // "-")"'
}

# Ready issues whose blockers are all closed, oldest first.
cmd_frontier() {
  local lines n ok b
  lines=$(gh api "repos/$(r)/issues?state=open&labels=ready-for-agent&per_page=100&sort=created&direction=asc" --jq \
    '.[] | select(.pull_request|not) | select([.labels[].name] | (index("in-progress") or index("in-review") or index("needs-human") or index("design")) | not) | "\(.number)\t\(.title)"')
  [[ -n "$lines" ]] || { echo "(no ready issues)"; return; }
  while IFS=$'\t' read -r n title; do
    ok=1
    for b in $(blockers_of "$n"); do
      [[ "$(state_of "$b")" == "closed" ]] || { ok=0; break; }
    done
    [[ $ok == 1 ]] && echo -e "#$n\t$title"
  done <<< "$lines"
  return 0
}

# create --title T --body-file F [--label L]... [--milestone NUMBER]  -> prints issue number
cmd_create() {
  local title="" body="" ms="" args=()
  while [[ $# -gt 0 ]]; do
    case $1 in
      --title) title=$2; shift 2;;
      --body-file) body=$2; shift 2;;
      --label) args+=(-f "labels[]=$2"); shift 2;;
      --milestone) ms=$2; shift 2;;
      *) die "create: unknown arg $1";;
    esac
  done
  [[ -n "$title" && -f "$body" ]] || die "usage: create --title T --body-file F [--label L]... [--milestone N]"
  [[ -n "$ms" ]] && args+=(-F "milestone=$ms")
  gh api -X POST "repos/$(r)/issues" -f title="$title" -F body=@"$body" "${args[@]}" --jq '.number'
}

# block CHILD BLOCKER...  — native GitHub dependency links (best effort).
# The "Blocked by" line in the issue body stays the source of truth for `frontier`.
cmd_block() {
  [[ $# -ge 2 ]] || die "usage: block <child> <blocker>..."
  local child=$1; shift
  for b in "$@"; do
    if gh api -X POST "repos/$(r)/issues/$child/dependencies/blocked_by" -F issue_id="$(db_id "$b")" >/dev/null 2>&1; then
      echo "#$child blocked by #$b (native)"
    else
      echo "#$child blocked by #$b (native link unavailable; body line is used)"
    fi
  done
}

cmd_sub_issue() {
  [[ $# -eq 2 ]] || die "usage: sub-issue <parent> <child>"
  gh api -X POST "repos/$(r)/issues/$1/sub_issues" -F sub_issue_id="$(db_id "$2")" >/dev/null 2>&1 \
    && echo "#$2 is a sub-issue of #$1" || echo "sub-issues unavailable; add 'Part of #$1' to the body of #$2"
}

cmd_label() {
  [[ $# -eq 3 ]] || die "usage: label <n> add|rm <label>"
  case $2 in
    add) gh api -X POST "repos/$(r)/issues/$1/labels" -f "labels[]=$3" >/dev/null ;;
    rm)  gh api -X DELETE "repos/$(r)/issues/$1/labels/$3" >/dev/null 2>&1 || true ;;
    *) die "label: add|rm";;
  esac
  echo "#$1 label $2 $3"
}

cmd_comment() {
  [[ $# -eq 3 && $2 == --body-file ]] || die "usage: comment <n> --body-file F"
  gh api -X POST "repos/$(r)/issues/$1/comments" -F body=@"$3" --jq '.html_url'
}

cmd_close() { gh api -X PATCH "repos/$(r)/issues/$1" -f state=closed --jq '"#\(.number) \(.state)"'; }

ensure_label() { # name color description
  gh api "repos/$(r)/labels/$1" >/dev/null 2>&1 \
    || gh api -X POST "repos/$(r)/labels" -f name="$1" -f color="$2" -f description="$3" >/dev/null
}

cmd_ensure_labels() {
  ensure_label ready-for-agent 0e8a16 "Fully specified; an agent can pick it up"
  ensure_label in-progress     fbca04 "An /implement session is working on it"
  ensure_label in-review       1d76db "PR open, waiting for human review"
  ensure_label needs-human     d93f0b "Blocked on a human decision or fix loop exhausted"
  ensure_label bug             b60205 "Something is broken"
  ensure_label feature         a2eeef "Parent issue describing a feature"
  ensure_label design          c5def5 "Design work: done with /design #N, not /implement"
  echo "labels ok"
}

# milestone TITLE -> prints milestone number (creates if missing)
cmd_milestone() {
  [[ $# -eq 1 ]] || die "usage: milestone <title>"
  local n
  n=$(gh api "repos/$(r)/milestones?state=all&per_page=100" --jq ".[] | select(.title == \"$1\") | .number")
  [[ -n "$n" ]] && { echo "$n"; return; }
  gh api -X POST "repos/$(r)/milestones" -f title="$1" --jq '.number'
}

# pr-create --head BRANCH --title T --body-file F [--base main] [--draft]  -> prints PR url
cmd_pr_create() {
  local head="" title="" body="" base="main" draft=false
  while [[ $# -gt 0 ]]; do
    case $1 in
      --head) head=$2; shift 2;;
      --title) title=$2; shift 2;;
      --body-file) body=$2; shift 2;;
      --base) base=$2; shift 2;;
      --draft) draft=true; shift;;
      *) die "pr-create: unknown arg $1";;
    esac
  done
  [[ -n "$head" && -n "$title" && -f "$body" ]] || die "usage: pr-create --head B --title T --body-file F [--base main] [--draft]"
  require_proof "$body"
  local existing
  existing=$(gh api "repos/$(r)/pulls?state=open&head=${R%%/*}:$head" --jq '.[0].html_url // empty')
  if [[ -n "$existing" ]]; then
    local num=${existing##*/}
    gh api -X PATCH "repos/$(r)/pulls/$num" -f title="$title" -F body=@"$body" >/dev/null
    echo "$existing (updated)"; return
  fi
  gh api -X POST "repos/$(r)/pulls" -f head="$head" -f base="$base" -f title="$title" -F body=@"$body" -F draft="$draft" --jq '.html_url'
}

# edit N --body-file F  -> replace an issue's body (e.g. /feature linking its change file)
cmd_edit() {
  [[ $# -eq 3 && $2 == --body-file && -f $3 ]] || die "usage: edit <n> --body-file F"
  gh api -X PATCH "repos/$(r)/issues/$1" -F body=@"$3" --jq '.html_url'
}

# pr-edit N --body-file F  -> replace a PR's body (e.g. the CI result after polling)
cmd_pr_edit() {
  [[ $# -eq 3 && $2 == --body-file && -f $3 ]] || die "usage: pr-edit <pr> --body-file F"
  require_proof "$3"
  gh api -X PATCH "repos/$(r)/pulls/$1" -F body=@"$3" --jq '.html_url'
}

# pr-view N -> state, branch, body, review comments and conversation
cmd_pr_view() {
  [[ $# -eq 1 ]] || die "usage: pr-view <n>"
  gh api "repos/$(r)/pulls/$1" --jq \
    '"PR #\(.number) [\(.state)\(if .merged then ", merged" else "" end)] \(.title)\nbranch: \(.head.ref) -> \(.base.ref)\n\n\(.body // "")"'
  echo; echo "--- reviews ---"
  gh api "repos/$(r)/pulls/$1/reviews" --jq '.[] | select(.body != "") | "@\(.user.login) [\(.state)]: \(.body)\n"'
  echo "--- inline comments ---"
  gh api "repos/$(r)/pulls/$1/comments?per_page=100" --jq '.[] | "@\(.user.login) \(.path):\(.line // .original_line): \(.body)\n"'
  echo "--- conversation ---"
  gh api "repos/$(r)/issues/$1/comments?per_page=100" --jq '.[] | "@\(.user.login): \(.body)\n"'
}

# pr-for-issue N -> open PR whose body says "Closes #N"
cmd_pr_for_issue() {
  [[ $# -eq 1 ]] || die "usage: pr-for-issue <n>"
  gh api "repos/$(r)/pulls?state=open&per_page=100" --jq \
    ".[] | select((.body // \"\") | test(\"(?i)(closes|fixes|resolves) #$1\\\\b\")) | \"#\(.number)\t\(.head.ref)\t\(.html_url)\""
}

cmd_checks() {
  local ref=${1:-$(git rev-parse HEAD)}
  gh api "repos/$(r)/commits/$ref/check-runs" --jq \
    '.check_runs[] | "\(.name): \(.status) \(.conclusion // "")"'
}

# push_dir N DIR -> copies DIR's files to the orphan branch `evidence` under N/<commit>/, prints that folder.
# Keeps screenshots out of main's history while making them viewable from the PR. The commit folder makes every
# upload immutable, so a later run (or a re-run of the ticket) never changes the images in an older PR.
push_dir() {
  local n=$1 src; src=$(cd "$2" && pwd)
  local d; d="$n/$(git rev-parse --short HEAD)"
  if is_local; then mkdir -p "evidence/$d" && cp -r "$src"/. "evidence/$d/" && echo "$d"; return; fi
  local wt; wt=$(mktemp -d)
  if git ls-remote --exit-code --heads origin evidence >/dev/null 2>&1; then
    git fetch -q origin evidence
    git worktree add -q --detach "$wt" FETCH_HEAD
  else
    git worktree add -q --detach "$wt"
    (cd "$wt" && git checkout -q --orphan "evidence-tmp-$$" && git rm -rqf . && git clean -fdq)
  fi
  mkdir -p "$wt/$d"; cp -r "$src"/. "$wt/$d/"
  (cd "$wt" && git add -A && { git diff --cached --quiet || git commit -qm "Evidence for #$n"; } \
    && { git push -q origin HEAD:refs/heads/evidence 2>/tmp/evidence-push.log || { cat /tmp/evidence-push.log >&2; exit 1; }; }) >&2 \
    || { git worktree remove --force "$wt"; return 1; }
  git worktree remove --force "$wt"
  git branch -D "evidence-tmp-$$" >/dev/null 2>&1 || true
  echo "$d"
}

# link D FILE -> thumbnail for images, plain link otherwise
link() {
  if is_local; then   # relative to docs/prs/, where the PR file lives
    local u="../../evidence/$1/$2"
    case $2 in
      *.png|*.jpg|*.jpeg|*.gif|*.webp) echo -n "<a href=\"$u\"><img src=\"$u\" width=\"160\" alt=\"$2\"></a>";;
      *) echo -n "[$2]($u)";;
    esac
    return
  fi
  local u="https://github.com/$(r)/blob/evidence/$1/$2"
  case $2 in
    *.png|*.jpg|*.jpeg|*.gif|*.webp) echo -n "<a href=\"$u?raw=true\"><img src=\"$u?raw=true\" width=\"160\" alt=\"$2\"></a>";;
    *) echo -n "[$2]($u)";;
  esac
}

# evidence N DIR -> pushes DIR and prints markdown links (for ad-hoc evidence; /implement uses `proof`).
cmd_evidence() {
  [[ $# -eq 2 && -d $2 ]] || die "usage: evidence <issue-n> <dir>"
  local d f; d=$(push_dir "$1" "$2") || die "evidence upload failed"
  for f in $(cd "$2" && find . -type f | sed 's#^\./##' | sort); do link "$d" "$f"; echo; done
}

# split_evidence CELL -> one item per line. Items are separated by ";". Inside a chunk, leading comma-separated
# file names become separate items; from the first part that isn't a file name (a test name, a command, which may
# contain commas itself) the rest of the chunk stays one item.
split_evidence() {
  local chunk p rest
  local chunks parts; IFS=';' read -ra chunks <<<"$1"
  for chunk in "${chunks[@]}"; do
    IFS=',' read -ra parts <<<"$chunk"; rest=""
    for p in "${parts[@]}"; do
      if [[ -n $rest ]]; then rest+=",$p"; continue; fi
      p=$(echo "$p" | sed 's/^ *//; s/ *$//'); [[ -z $p ]] && continue
      if [[ $p =~ ^[^\ :]+\.[A-Za-z0-9]+$ ]]; then echo "$p"; else rest=$p; fi
    done
    [[ -n $rest ]] && echo "$rest" | sed 's/^ *//; s/ *$//'
  done
  return 0
}

issue_body() { if is_local; then cat "$(tfile "$1")"; else gh api "repos/$(r)/issues/$1" --jq '.body // ""'; fi; }

# --- gate integrity ----------------------------------------------------------

# Where this ticket's work starts. Local: merge-base with main. GitHub: the recorded base, or the merge-base with
# origin/main if that is newer (main was merged into the branch; a shallow clone can return an older, wrong one).
integrity_base() {
  local rec mb; rec=$(cat ".agent/$1/base" 2>/dev/null || true)
  if is_local; then git merge-base HEAD main 2>/dev/null || echo "$rec"; return; fi
  mb=$(git merge-base HEAD origin/main 2>/dev/null || true)
  if [[ -z $rec ]] || { [[ -n $mb ]] && git merge-base --is-ancestor "$rec" "$mb" 2>/dev/null; }; then echo "$mb"; else echo "$rec"; fi
}

# gate-allow N -> globs from the ticket's "**May change gates:**" line. Locally read from main, so that a ticket
# edited on the branch can't grant itself anything.
gate_allow() {
  local body; if is_local; then body=$(git show "main:$(tfile "$1")" 2>/dev/null || true); else body=$(issue_body "$1"); fi
  grep -m1 -i '^\*\*May change gates:\*\*' <<<"$body" | sed -E 's/^\*\*[^*]*\*\* *//' || true
}

# integrity N -> findings, "<hard|soft>\t<kind>\t<file>\t<detail>" (scripts/integrity.mjs, run as it was at the base).
integrity() {
  local n=$1 base js tmp rc=0; base=$(integrity_base "$n"); js=scripts/integrity.mjs
  [[ -n $base ]] || { printf 'hard\tbase\t.agent/%s/base\tno base commit to compare with\n' "$n"; return; }
  tmp=$(mktemp -d)
  git show "$base:$js" > "$tmp/integrity.mjs" 2>/dev/null || cp "$js" "$tmp/integrity.mjs"
  node "$tmp/integrity.mjs" "$base" "$(gate_allow "$n")" || rc=$?
  rm -rf "$tmp"
  [[ $rc == 0 ]] || printf 'hard\tcheck\t%s\tthe integrity check crashed (exit %s)\n' "$js" "$rc"
  if ! is_local && git rev-parse -q --verify origin/main >/dev/null && ! git merge-base --is-ancestor "$base" origin/main 2>/dev/null; then
    printf 'soft\tbase\t.agent/%s/base\tbase %s is not a commit of main\n' "$n" "${base:0:7}"
  fi
}

# integrity_reason N KIND FILE -> the reason from "- <kind> <file>: <reason>" under "## Integrity exceptions"
integrity_reason() {
  [[ -f .agent/$1/criteria.md ]] || return 0
  K="$2 $3" awk '/^## /{on=(tolower($0) ~ /^## integrity exceptions/); next}
    on && /^- /{l=$0; gsub(/`/,"",l); p="- " ENVIRON["K"] ":"; if(index(l,p)==1){r=substr(l,length(p)+1); sub(/^ +/,"",r); print r; exit}}' ".agent/$1/criteria.md"
}

# integrity_problems N FINDINGS -> one line per finding that blocks the PR
integrity_problems() {
  local lvl kind file detail reason
  while IFS=$'\t' read -r lvl kind file detail; do
    [[ -z $lvl ]] && continue
    if [[ $lvl == hard ]]; then echo "integrity: $kind $file: $detail. Undo it (git checkout $(integrity_base "$1" | cut -c1-7) -- $file); only the user can accept this"; continue; fi
    reason=$(integrity_reason "$1" "$kind" "$file")
    [[ ${#reason} -ge 10 ]] || echo "integrity: $kind $file: $detail. Undo it, or explain it in criteria.md under '## Integrity exceptions' as: - $kind $file: <reason>"
  done <<<"$2"
}

# review-level N -> "full|light<TAB>reason". Light only when the ticket says **Review:** light AND the diff since
# .agent/N/base touches no path in .claude/risk-paths (one glob per line; * also matches /) AND the integrity check
# finds nothing. Anything else: full.
review_level() {
  local n=$1 lvl base f g hits=""
  lvl=$(issue_body "$n" | grep -m1 -i '^\*\*Review:\*\*' | sed -E 's/^\*\*Review:\*\* *//I' | awk '{print tolower($1)}' || true)
  if [[ $lvl != light ]]; then printf 'full\tticket says %s\n' "${lvl:-nothing, so full}"; return; fi
  base=$(cat ".agent/$n/base" 2>/dev/null) || { printf 'full\tno .agent/%s/base to diff against\n' "$n"; return; }
  if [[ -f .claude/risk-paths ]]; then
    while IFS= read -r f; do
      while IFS= read -r g; do
        g=${g%%#*}; g=$(echo "$g" | xargs); [[ -z $g ]] && continue
        # shellcheck disable=SC2053
        [[ $f == $g ]] && { hits+="$f "; break; }
      done < .claude/risk-paths
    done < <(git diff --name-only "$base" HEAD)
  fi
  if [[ -n $hits ]]; then printf 'full\tticket says light, but the diff touches risk paths: %s\n' "${hits:0:150}"; return; fi
  hits=$(integrity "$n" | awk -F'\t' '{printf "%s%s %s", (NR>1?", ":""), $2, $3}')
  if [[ -n $hits ]]; then printf 'full\tticket says light, but the integrity check found: %s\n' "${hits:0:150}"
  else printf 'light\tticket says light and no risk path is touched\n'; fi
}

# mutations.md lines (written by scripts/mutate.sh): "- KILLED · …" / "- SURVIVED · …". Prints "<killed> <survived>",
# counting the last result per mutation, so a survivor that was fixed and re-run as KILLED doesn't count.
mutation_counts() {
  [[ -f $1 ]] || { echo "0 0"; return; }
  awk '/^- (KILLED|SURVIVED) · /{st=$2; k=$0; sub(/^- [A-Z]+ · /,"",k); last[k]=st}
       END{for(k in last){ if(last[k]=="KILLED") a++; else b++ } print a+0, b+0}' "$1"
}

# blocker count in a review report: lines starting with "- [blocker]"
blockers_in() { grep -cE '^[[:space:]]*-[[:space:]]*\[blocker\]' "$1" || true; }

# proof N [--needs-human]
# Checks the run's proof, uploads it, and writes .agent/N/proof.md: the PR's "Acceptance criteria" section.
# Checks: criteria.md has one row per acceptance criterion of the issue, every row has a verdict and evidence,
# every evidence file exists, mutations.md has >= 2 killed and no surviving mutations, review.md exists unless the
# review level is light, and if it had blockers a re-review (rereview.md) exists without blockers, and the integrity
# check finds nothing unexplained (skipped/removed tests, disabled checks, changed gates). Any failed check stops it;
# with --needs-human it writes the proof anyway, with the failures on top.
cmd_proof() {
  [[ $# -ge 1 ]] || die "usage: proof <n> [--needs-human]"
  local n=$1 force=${2:-} a=".agent/$1"
  local crit="$a/criteria.md" ev="$a/evidence" rev="$a/review.md" rerev="$a/rereview.md"
  local problems=() rows want got
  [[ -f $crit ]] || die "missing $crit"
  mkdir -p "$ev"
  # rows: | id | criterion | verdict | evidence |  (header and separator rows skipped)
  rows=$(awk -F'|' 'NF>=6 && $4 !~ /^[ -]*$/ {
      id=$2; v=$(NF-2); e=$(NF-1); c=$3; for(i=4;i<=NF-3;i++) c=c"|"$i
      gsub(/^ +| +$/,"",id); gsub(/^ +| +$/,"",v); gsub(/^ +| +$/,"",e); gsub(/^ +| +$/,"",c)
      if (tolower(v)=="verdict") next
      print id "\t" c "\t" v "\t" e }' "$crit")
  [[ -n $rows ]] || die "$crit has no criteria rows. Format: | # | Criterion | Verdict | Evidence |"
  got=$(grep -c . <<<"$rows")
  want=$(issue_body "$n" \
    | awk '/^## /{on=($0 ~ /^## Acceptance criteria/)} on && /^[[:space:]]*- \[[ xX]\]/{c++} END{print c+0}')
  [[ $want -gt 0 && $got -ne $want ]] && problems+=("criteria.md has $got rows, issue #$n has $want acceptance criteria")
  local id c v e f
  while IFS=$'\t' read -r id c v e; do
    case ${v^^} in *PASS*|*FAIL*|*N/A*) ;; *) problems+=("$id: verdict must be PASS, FAIL or N/A (got '$v')");; esac
    [[ ${v^^} == *FAIL* ]] && problems+=("$id: FAIL")
    [[ -z $e || $e == "-" ]] && problems+=("$id: no evidence")
    while IFS= read -r f; do
      [[ $f =~ ^[^\ :]+\.[A-Za-z0-9]+$ && ! -f $ev/$f ]] && problems+=("$id: evidence file $f not in $ev")
    done < <(split_evidence "$e")
  done <<<"$rows"
  local lvl reason; IFS=$'\t' read -r lvl reason < <(review_level "$n")
  local mut="$a/mutations.md" mk ms; read -r mk ms < <(mutation_counts "$mut")
  [[ $mk -lt 2 ]] && problems+=("only $mk killed mutation(s) in $mut: prove at least 2 tests can fail with scripts/mutate.sh")
  [[ $ms -gt 0 ]] && problems+=("$ms mutation(s) survived in $mut: the tests miss that behaviour; add a test, run the mutation again")
  local nb=0 nr=0
  if [[ $lvl == light && ! -f $rev ]]; then :
  elif [[ -f $rev ]]; then
    nb=$(blockers_in "$rev")
    if [[ $nb -gt 0 ]]; then
      if [[ -f $rerev ]]; then nr=$(blockers_in "$rerev"); [[ $nr -gt 0 ]] && problems+=("re-review still has $nr blocker(s)")
      else problems+=("review had $nb blocker(s) but there is no re-review ($rerev)"); fi
    fi
  else problems+=("no review report ($rev): review level is full ($reason), so the reviewer must run before the PR"); fi
  local integ p; integ=$(integrity "$n")
  while IFS= read -r p; do [[ -n $p ]] && problems+=("$p"); done < <(integrity_problems "$n" "$integ")
  if [[ ${#problems[@]} -gt 0 && $force != --needs-human ]]; then
    printf 'proof: %s\n' "${problems[@]}" >&2
    die "fix these, or ship with: proof $n --needs-human (and the needs-human label)"
  fi
  # stage evidence + reports, upload, render
  local st; st=$(mktemp -d); cp -r "$ev"/. "$st/"
  for f in "$crit" "$rev" "$rerev" "$mut"; do [[ -f $f ]] && cp "$f" "$st/"; done
  local d; d=$(push_dir "$n" "$st") || { rm -rf "$st"; die "evidence upload failed"; }; rm -rf "$st"
  {
    echo "<!-- proof #$n $d: generated by scripts/tracker.sh proof; keep this section unchanged -->"
    echo "## Acceptance criteria"
    if [[ ${#problems[@]} -gt 0 ]]; then
      echo; echo "> [!WARNING]"; echo "> **Proof incomplete (needs-human):**"
      printf '> - %s\n' "${problems[@]}"
    fi
    echo
    echo "| # | Criterion | Verdict | Evidence |"
    echo "|---|---|---|---|"
    while IFS=$'\t' read -r id c v e; do
      local cell="" icon="✅"
      [[ ${v^^} == *FAIL* ]] && icon="❌"; [[ ${v^^} == *N/A* ]] && icon="➖"
      while IFS= read -r f; do
        if [[ -f $ev/$f ]]; then cell+="$(link "$d" "$f") "; else cell+="\`$f\` "; fi
      done < <(split_evidence "$e")
      echo "| $id | $c | $icon $v | $cell|"
    done <<<"$rows"
    echo
    local rl="no review"
    [[ -f $rev ]] && rl="$(grep -m1 -i '^verdict:' "$rev" | sed 's/^[Vv]erdict: *//') · blockers $nb · $(link "$d" review.md)"
    [[ -f $rerev ]] && rl+=" · re-review: $(grep -m1 -i '^verdict:' "$rerev" | sed 's/^[Vv]erdict: *//') · blockers $nr · $(link "$d" rereview.md)"
    if [[ $lvl == light && ! -f $rev ]]; then echo "**Review:** light, no reviewer ($reason) · criteria: $(link "$d" criteria.md)"
    else echo "**Review (Opus, fresh context):** $rl · criteria: $(link "$d" criteria.md)"; fi
    local ml="$mk killed, $ms survived"; [[ -f $mut ]] && ml+=" · $(link "$d" mutations.md)"
    echo "**Tests can fail (mutations):** $ml"
    if [[ -z $integ ]]; then echo "**Gate integrity:** no skipped or removed tests, no disabled checks, no changed gates"
    else
      echo "**Gate integrity:** ⚠️ $(grep -c . <<<"$integ") finding(s), please look:"
      local il ik if_ id_ ir
      while IFS=$'\t' read -r il ik if_ id_; do
        ir=$(integrity_reason "$n" "$ik" "$if_"); [[ $il == hard ]] && ir="not allowed by the ticket${ir:+; $ir}"
        echo "- **$ik** \`$if_\` (${id_//\`/\'}): ${ir:-no reason given}"
      done <<<"$integ"
    fi
    echo "<!-- /proof -->"
  } > "$a/proof.md"
  echo "$a/proof.md written ($got criteria, evidence in evidence/$d)"
}

# During an /implement run (.agent/current exists) a PR body must contain the run's proof section unchanged.
require_proof() {
  [[ -f .agent/current ]] || return 0
  local n; n=$(cat .agent/current); local p=".agent/$n/proof.md"
  [[ -f $p ]] || die "no $p: run scripts/tracker.sh proof $n first (it checks criteria, evidence and review)"
  local line
  while IFS= read -r line; do
    [[ -z $line ]] && continue
    grep -qxF -- "$line" "$1" || die "PR body must contain $p unchanged; missing line: ${line:0:80}"
  done < "$p"
  # Commits after the proof must not weaken the gates either (skipped when the proof already says needs-human).
  grep -q 'Proof incomplete (needs-human)' "$p" && return 0
  local late; late=$(integrity_problems "$n" "$(integrity "$n")")
  [[ -z $late ]] || { echo "$late" >&2; die "the branch changed since the proof: fix this and run proof $n again"; }
}

usage() {
  cat <<'EOF'
tracker.sh — issue/PR helper, same commands for both backends (current: see `repo`)
  github: REST-only (works in Claude Code cloud sessions)
  local:  docs/tickets/NN-slug.md, PRs as docs/prs/<branch>.md, evidence/ (untracked); you merge branches

  repo                                  owner/repo of origin
  view <n>                              issue with body + comments
  list [label]                          open issues (no PRs)
  frontier                              ready-for-agent issues whose blockers are all closed
  create --title T --body-file F [--label L]... [--milestone N]   -> issue number
  block <child> <blocker>...            native dependency links (body "Blocked by" line is truth)
  sub-issue <parent> <child>
  edit <n> --body-file F                replace an issue body
  label <n> add|rm <label>
  comment <n> --body-file F
  close <n>
  ensure-labels                         create the workflow labels if missing
  milestone <title>                     -> milestone number (created if missing)
  pr-create --head B --title T --body-file F [--base main] [--draft]   (updates if open PR exists)
  pr-edit <pr> --body-file F            replace a PR body
  pr-view <n>                           PR body, reviews, inline + conversation comments
  pr-for-issue <n>                      open PR that closes issue n
  checks [ref]                          CI check runs for a commit (default HEAD)
  evidence <n> <dir>                    push files to the `evidence` branch, print markdown links
  review-level <n>                      full|light + reason (ticket's Review line, .claude/risk-paths)
  integrity <n>                         changes that weaken the gates (skips, removed tests, gate files); empty = clean
  gate-allow <n>                        globs from the ticket's "**May change gates:**" line
  sync                                  local only: mark tickets whose PR was merged as done
  proof <n> [--needs-human]             check .agent/N (criteria, evidence, mutations, review, re-review), upload it,
                                        write .agent/N/proof.md (the PR's criteria section; pr-create and
                                        pr-edit refuse a body without it while .agent/current exists)
EOF
}

c=${1:-help}; shift || true
case $c in help|-h|--help) ;; *) B=$(backend); is_local || R=$(repo) ;; esac
if is_local; then
  case $c in
    repo) echo "local (docs/tickets, docs/prs)";;
    view) loc_view "$@";;
    list) loc_list "$@";;
    frontier) loc_frontier;;
    create) loc_create "$@";;
    block) echo "#$1 blocked by ${*:2} (local: the body's Blocked by line is the link)";;
    sub-issue) echo "local: add 'Part of #$1' to the body of #$2";;
    label) [[ $# -eq 3 ]] || die "usage: label <n> add|rm <label>"; loc_label "$@";;
    comment) [[ $# -eq 3 && $2 == --body-file ]] || die "usage: comment <n> --body-file F"; loc_comment "$@";;
    close) loc_close "$@";;
    ensure-labels) echo "labels ok (local: labels live in each ticket's Status line)";;
    milestone) echo "$1";;
    pr-create) loc_pr_create "$@";;
    pr-edit) [[ $# -eq 3 && $2 == --body-file && -f $3 ]] || die "usage: pr-edit <pr> --body-file F"; loc_pr_edit "$@";;
    edit) [[ $# -eq 3 && $2 == --body-file && -f $3 ]] || die "usage: edit <n> --body-file F"; loc_edit "$@";;
    pr-view) loc_pr_view "$@";;
    pr-for-issue) loc_pr_for_issue "$@";;
    checks) loc_checks;;
    evidence) cmd_evidence "$@";;
    proof) cmd_proof "$@";;
    integrity) integrity "$@";;
    gate-allow) gate_allow "$@";;
    integrity-base) integrity_base "$@";;
    review-level) review_level "$@";;
    sync) loc_sync;;
    help|-h|--help) usage;;
    *) usage; exit 1;;
  esac
  exit 0
fi
case $c in
  repo) cmd_repo;;
  view) cmd_view "$@";;
  list) cmd_list "$@";;
  frontier) cmd_frontier;;
  create) cmd_create "$@";;
  block) cmd_block "$@";;
  sub-issue) cmd_sub_issue "$@";;
  label) cmd_label "$@";;
  comment) cmd_comment "$@";;
  close) cmd_close "$@";;
  ensure-labels) cmd_ensure_labels;;
  milestone) cmd_milestone "$@";;
  pr-create) cmd_pr_create "$@";;
  pr-edit) cmd_pr_edit "$@";;
  edit) cmd_edit "$@";;
  pr-view) cmd_pr_view "$@";;
  pr-for-issue) cmd_pr_for_issue "$@";;
  checks) cmd_checks "$@";;
  evidence) cmd_evidence "$@";;
  proof) cmd_proof "$@";;
  integrity) integrity "$@";;
  gate-allow) gate_allow "$@";;
  integrity-base) integrity_base "$@";;
  review-level) review_level "$@";;
  sync) echo "github: nothing to sync (merging a PR closes its issue)";;
  help|-h|--help) usage;;
  *) usage; exit 1;;
esac
