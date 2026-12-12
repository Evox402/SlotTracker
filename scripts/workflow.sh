#!/usr/bin/env bash
# workflow.sh: installs and updates the ai-dev-workflow files in a project.
#   init <dir>                  (run it from a clone of ai-dev-workflow) set up <dir> as a project; keeps existing files
#   update [vX.Y.Z] [--force]   (run it in a project, on main) update to the newest or the given version, on its own
#                               branch, as a PR when there is a GitHub remote. Stops when you changed a workflow file
#                               that also changed in the template; --force takes the template's file instead
#   status                      installed and newest version, workflow files changed in this project
# Which files belong to the workflow: .claude/workflow-files. Installed version: .workflow-version.
# Source: the GitHub repo, or $WORKFLOW_SOURCE (a local clone or another URL). A project without .workflow-version:
# WORKFLOW_FROM=vX.Y.Z says which version its files came from.
set -euo pipefail

REPO=Evox402/ai-dev-workflow
die() { echo "workflow: $*" >&2; exit 1; }
TMP=""; trap '[[ -z $TMP ]] || rm -rf "$TMP"' EXIT

fetch_source() { # -> $TMP/src
  TMP=$(mktemp -d)
  if [[ -n ${WORKFLOW_SOURCE:-} ]]; then git clone -q "$WORKFLOW_SOURCE" "$TMP/src"
  else
    gh repo clone "$REPO" "$TMP/src" -- -q 2>/dev/null || git clone -q "https://github.com/$REPO.git" "$TMP/src" 2>/dev/null \
      || die "can't read $REPO (private: you need access). Or set WORKFLOW_SOURCE=<path to a local clone>"
  fi
}
newest() { git -C "$1" tag -l 'v[0-9]*.[0-9]*.[0-9]*' | sort -V | tail -n1; }

# globs <kind: own|note> < workflow-files
globs() { sed 's/#.*//' | awk -v k="$1" 'NF==1 && k=="own"{print $1} NF==2 && $1=="note" && k=="note"{print $2}'; }
# matching REF GLOBS -> files of the source at REF that match one of the globs
matching() {
  local f g
  while IFS= read -r f; do
    while IFS= read -r g; do
      # shellcheck disable=SC2053
      [[ -n $g && $f == $g ]] && { echo "$f"; break; }
    done <<<"$2"
  done < <(git -C "$SRC" ls-tree -r --name-only "$1")
  return 0
}
in_source() { git -C "$SRC" cat-file -e "$1:$2" 2>/dev/null; }
same_as() { git -C "$SRC" show "$1:$2" 2>/dev/null | cmp -s - "$2"; } # REF FILE: project file equals the source's
installed() { if [[ -f .workflow-version ]]; then head -n1 .workflow-version; else echo "${WORKFLOW_FROM:-}"; fi; }

cmd_init() {
  [[ $# -eq 1 ]] || die "usage: init <dir>"
  local src dir=$1 f n=0 kept=() fresh=0
  src=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
  [[ -d $src/template-dev ]] || die "run init from a clone of ai-dev-workflow, e.g. ~/ai-dev-workflow/scripts/workflow.sh init MyApp"
  mkdir -p "$dir"; dir=$(cd "$dir" && pwd)
  [[ $dir != "$src" ]] || die "that is the workflow repo itself"
  [[ ! -f $dir/.workflow-version ]] || die "$dir already uses the workflow ($(head -n1 "$dir/.workflow-version")): run update there"
  local top; top=$(git -C "$dir" rev-parse --show-toplevel 2>/dev/null || true)
  [[ $top == "$dir" ]] || { git -C "$dir" init -q -b main; fresh=1; }
  while IFS= read -r f; do
    case $f in README.md|template-dev/*) continue ;; esac
    if [[ -e $dir/$f ]]; then kept+=("$f"); continue; fi
    mkdir -p "$dir/$(dirname "$f")"; cp -p "$src/$f" "$dir/$f"; n=$((n + 1))
  done < <(git -C "$src" ls-files)
  echo "$n files added to $dir ($(head -n1 "$src/.workflow-version"))."
  if [[ ${#kept[@]} -gt 0 ]]; then
    echo "Already there and kept as they are; compare them with the template yourself:"; printf '  %s\n' "${kept[@]}"
  fi
  if [[ $fresh == 1 && ${#kept[@]} -eq 0 ]]; then
    (cd "$dir" && git add -A && git commit -qm "Start from ai-dev-workflow $(head -n1 .workflow-version)") && echo "Committed on main."
  else echo "Not committed: check with git status, then commit on main."; fi
  echo "Next: open Claude Code in $dir and run /brainstorm <your idea>."
}

cmd_status() {
  local from new f; from=$(installed); [[ -n $from ]] || die "no .workflow-version here"
  fetch_source; SRC=$TMP/src; new=$(newest "$SRC")
  echo "installed $from, newest $new"
  for f in $(matching "$from" "$(git -C "$SRC" show "$from:.claude/workflow-files" 2>/dev/null | globs own)"); do
    same_as "$from" "$f" || echo "changed here: $f"
  done
}

cmd_update() {
  local to="" force="" a
  for a in "$@"; do case $a in --force) force=1 ;; v*) to=$a ;; *) die "update: unknown argument $a" ;; esac; done
  cd "$(git rev-parse --show-toplevel)"
  [[ ! -d template-dev ]] || die "this is the workflow repo, or a new project before /scaffold removed template-dev/"
  [[ ! -f .agent/current ]] || die "an /implement run is active (.agent/current): finish it first"
  [[ -z $(git status --porcelain) ]] || die "uncommitted changes: commit or stash them first"
  [[ $(git branch --show-current) == main ]] || die "switch to main first"
  [[ -n $(installed) ]] || die "no .workflow-version here. Set WORKFLOW_FROM=<the version this project's files came from>"
  fetch_source; SRC=$TMP/src
  [[ -n $to ]] || to=$(newest "$SRC")
  git -C "$SRC" checkout -q "$to" 2>/dev/null || die "no version $to"
  # The new version's script does the work, so a fix in the updater applies right away.
  local script=$SRC/scripts/workflow.sh; [[ -f $script ]] || die "$to has no updater"
  WORKFLOW_SRC_DIR=$SRC bash "$script" _apply "$(installed)" "$to" "$force"
}

# _apply FROM TO FORCE: runs in the project; $WORKFLOW_SRC_DIR is a clone checked out at TO
cmd_apply() {
  SRC=$WORKFLOW_SRC_DIR; local from=$1 to=$2 force=$3
  git -C "$SRC" rev-parse -q --verify "$from^{commit}" >/dev/null || die "unknown installed version $from"
  [[ $from != "$to" ]] || { echo "already on $to"; return; }
  local own oldown notes f take=() drop=() mine=() clash=()
  own=$(globs own < "$SRC/.claude/workflow-files"); notes=$(globs note < "$SRC/.claude/workflow-files")
  oldown=$(git -C "$SRC" show "$from:.claude/workflow-files" 2>/dev/null | globs own || true); oldown=${oldown:-$own}
  while IFS= read -r f; do
    [[ -n $f ]] || continue
    if same_as "$to" "$f"; then continue; fi                                             # up to date already
    if [[ -e $f ]] && ! same_as "$from" "$f"; then                                       # changed here …
      if in_source "$from" "$f" && git -C "$SRC" diff --quiet "$from" "$to" -- "$f"; then mine+=("$f"); continue; fi
      [[ -n $force ]] || { clash+=("$f"); continue; }                                    # … and in the template
    elif [[ ! -e $f ]] && in_source "$from" "$f" && git -C "$SRC" diff --quiet "$from" "$to" -- "$f"; then
      mine+=("$f (deleted here)"); continue
    fi
    take+=("$f")
  done < <(matching "$to" "$own")
  while IFS= read -r f; do
    [[ -n $f && -e $f ]] || continue
    in_source "$to" "$f" && continue
    if same_as "$from" "$f" || [[ -n $force ]]; then drop+=("$f"); else clash+=("$f"); fi # gone in the template
  done < <(matching "$from" "$oldown")

  if [[ ${#clash[@]} -gt 0 ]]; then
    echo "Nothing changed. These workflow files were changed in this project and in the template ($from → $to):"
    for f in "${clash[@]}"; do
      echo; echo "=== $f: this project's changes since $from"
      git -C "$SRC" show "$from:$f" 2>/dev/null > "$TMP_APPLY/old" || : > "$TMP_APPLY/old"
      diff -u --label "$from" --label "this project" "$TMP_APPLY/old" "$f" | head -n 60 || true
    done
    echo; echo "Move what you need to a project file or into ai-dev-workflow, then run update --force (takes the template's files)."
    exit 1
  fi

  local branch=workflow-$to; git checkout -q -b "$branch" || die "branch $branch exists already: merge or delete it first"
  for f in "${take[@]+"${take[@]}"}"; do mkdir -p "$(dirname "$f")"; cp -p "$SRC/$f" "$f"; done
  for f in "${drop[@]+"${drop[@]}"}"; do git rm -q "$f"; done
  # Project files that are new in this version: start from the template's copy.
  local started=() changed=()
  while IFS= read -r f; do
    [[ -n $f ]] || continue
    if [[ ! -e $f ]] && ! in_source "$from" "$f"; then mkdir -p "$(dirname "$f")"; cp -p "$SRC/$f" "$f"; started+=("$f")
    elif in_source "$from" "$f" && ! git -C "$SRC" diff --quiet "$from" "$to" -- "$f"; then changed+=("$f"); fi
  done < <(matching "$to" "$notes")
  echo "$to" > .workflow-version
  {
    echo "Updates the workflow files from ai-dev-workflow $from to $to. Project files are untouched."
    echo; [[ ! -f $SRC/template-dev/CHANGELOG.md ]] || awk -v from="$from" '/^## v/{on=($2!=from) && !stop; if($2==from) stop=1} on' "$SRC/template-dev/CHANGELOG.md"
    if [[ ${#started[@]} -gt 0 ]]; then echo; echo "**New project files** (yours to fill in):"; printf -- '- `%s`\n' "${started[@]}"; fi
    if [[ ${#mine[@]} -gt 0 ]]; then echo; echo "**Workflow files changed in this project, kept:**"; printf -- '- `%s`\n' "${mine[@]}"; fi
    if [[ ${#changed[@]} -gt 0 ]]; then
      echo; echo "**Project files that changed in the template.** Nothing was applied; take over what fits:"
      for f in "${changed[@]}"; do
        echo; echo "<details><summary><code>$f</code></summary>"; echo; echo '````diff'
        git -C "$SRC" diff "$from" "$to" -- "$f" | tail -n +5; echo '````'; echo "</details>"
      done
    fi
  } > "$TMP_APPLY/body.md"
  git add -A
  git commit -qm "Update workflow: ai-dev-workflow $from → $to"
  echo "updated $from → $to on branch $branch: ${#take[@]} files replaced, ${#drop[@]} removed"; echo; cat "$TMP_APPLY/body.md"; echo
  if git remote get-url origin 2>/dev/null | grep -q github; then
    git push -q -u origin "$branch" && scripts/tracker.sh pr-create --head "$branch" --title "Update workflow to $to" --body-file "$TMP_APPLY/body.md"
  else echo "No GitHub remote. Merge it yourself: git checkout main && git merge --no-ff $branch"; fi
}

main() {
  local c=${1:-help}; shift || true
  case $c in
    init) cmd_init "$@" ;;
    update) cmd_update "$@" ;;
    status) cmd_status ;;
    _apply) TMP=$(mktemp -d); TMP_APPLY=$TMP; cmd_apply "$@" ;;
    *) sed -n '2,11p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//' ;;
  esac
}
# One call on the last line: bash has read the whole file before an update replaces it.
main "$@"; exit
