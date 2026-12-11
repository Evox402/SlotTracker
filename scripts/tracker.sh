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

# blocker count in a review report: lines starting with "- [blocker]"
blockers_in() { grep -cE '^[[:space:]]*-[[:space:]]*\[blocker\]' "$1" || true; }

# proof N [--needs-human]
# Checks the run's proof, uploads it, and writes .agent/N/proof.md: the PR's "Acceptance criteria" section.
# Checks: criteria.md has one row per acceptance criterion of the issue, every row has a verdict and evidence,
# every evidence file exists, review.md exists, and if it had blockers a re-review (rereview.md) exists without
# blockers. Any failed check stops it; with --needs-human it writes the proof anyway, with the failures on top.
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
  want=$(gh api "repos/$(r)/issues/$n" --jq '.body // ""' \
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
  local nb=0 nr=0
  if [[ -f $rev ]]; then
    nb=$(blockers_in "$rev")
    if [[ $nb -gt 0 ]]; then
      if [[ -f $rerev ]]; then nr=$(blockers_in "$rerev"); [[ $nr -gt 0 ]] && problems+=("re-review still has $nr blocker(s)")
      else problems+=("review had $nb blocker(s) but there is no re-review ($rerev)"); fi
    fi
  else problems+=("no review report ($rev): the reviewer must run before the PR"); fi
  if [[ ${#problems[@]} -gt 0 && $force != --needs-human ]]; then
    printf 'proof: %s\n' "${problems[@]}" >&2
    die "fix these, or ship with: proof $n --needs-human (and the needs-human label)"
  fi
  # stage evidence + reports, upload, render
  local st; st=$(mktemp -d); cp -r "$ev"/. "$st/"
  for f in "$crit" "$rev" "$rerev"; do [[ -f $f ]] && cp "$f" "$st/"; done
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
    echo "**Review (Opus, fresh context):** $rl · criteria: $(link "$d" criteria.md)"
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
  proof <n> [--needs-human]             check .agent/N (criteria, evidence, review, re-review), upload it,
                                        write .agent/N/proof.md (the PR's criteria section; pr-create and
                                        pr-edit refuse a body without it while .agent/current exists)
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
  proof) cmd_proof "$@";;
  help|-h|--help) usage;;
  *) usage; exit 1;;
esac
