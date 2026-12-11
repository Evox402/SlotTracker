#!/usr/bin/env bash
# tracker.sh — GitHub issue/PR operations for agents, REST only.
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

# evidence N DIR -> pushes DIR's files to the orphan branch `evidence` under N/<commit>/ and prints markdown links.
# Keeps screenshots out of main's history while making them viewable from the PR. The commit folder makes every
# upload immutable, so a later run (or a re-run of the ticket) never changes the images in an older PR.
cmd_evidence() {
  [[ $# -eq 2 && -d $2 ]] || die "usage: evidence <issue-n> <dir>"
  local n=$1 src; src=$(cd "$2" && pwd)
  local d; d="$n/$(git rev-parse --short HEAD)"
  local wt; wt=$(mktemp -d)
  if git ls-remote --exit-code --heads origin evidence >/dev/null 2>&1; then
    git fetch -q origin evidence
    git worktree add -q --detach "$wt" FETCH_HEAD
  else
    git worktree add -q --detach "$wt"
    (cd "$wt" && git checkout -q --orphan "evidence-tmp-$$" && git rm -rqf . && git clean -fdq)
  fi
  mkdir -p "$wt/$d"; cp -r "$src"/. "$wt/$d/"
  (cd "$wt" && git add -A && git commit -qm "Evidence for #$n" \
    && { git push -q origin HEAD:refs/heads/evidence 2>/tmp/evidence-push.log || { cat /tmp/evidence-push.log >&2; exit 1; }; })
  git worktree remove --force "$wt"
  git branch -D "evidence-tmp-$$" >/dev/null 2>&1 || true
  local f
  for f in $(cd "$src" && find . -type f | sed 's#^\./##' | sort); do
    case $f in
      *.png|*.jpg|*.jpeg|*.gif|*.webp) u="https://github.com/$(r)/blob/evidence/$d/$f?raw=true"
        echo "<a href=\"$u\"><img src=\"$u\" width=\"180\" alt=\"$f\"></a>";;
      *) echo "[${f}](https://github.com/$(r)/blob/evidence/$d/$f)";;
    esac
  done
}

usage() {
  cat <<'EOF'
tracker.sh — REST-only GitHub helper (works in Claude Code cloud sessions)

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
EOF
}

c=${1:-help}; shift || true
case $c in help|-h|--help) ;; *) R=$(repo) ;; esac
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
  help|-h|--help) usage;;
  *) usage; exit 1;;
esac
