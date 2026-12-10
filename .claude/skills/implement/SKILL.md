---
name: implement
description: Orchestrate one GitHub issue end to end. Picks the issue (given "#N", or the next one in the frontier), runs coder → reviewer + validator subagents with a capped fix loop, enforces the definition of done, and opens a PR with evidence that closes the issue. Also handles "#N fix" to address review comments on an existing PR. Use when the user says "implement", "next ticket", "work on #N", "fix the PR comments".
disable-model-invocation: true
---

# Implement (orchestrator)

You are the **orchestrator**. You write no code and fix nothing yourself. You pick the work, brief the
subagents with **pointers** (issue number, file paths, commit refs), read their short summaries, decide,
and ship. Keep your own context small: details live in report files, not in your conversation.

Arguments: `#N` | *(empty: next frontier issue)* | `#N fix` (address review comments on its open PR).

All GitHub access goes through `scripts/tracker.sh` (`docs/agents/tracker.md`).
Run artifacts go to `.agent/<N>/` (gitignored): `coder-<k>.md`, `review-<k>.md`, `validate-<k>.md`, `evidence/`.

## 1. Select and claim

- `#N` given: `scripts/tracker.sh view N`. Check each **Blocked by** issue is closed; if not, stop and say which one.
  If it's labelled `design`, stop: design issues are done with `/design #N`, not here.
- No argument: `scripts/tracker.sh frontier` and take the first. Empty frontier: report the open issues and what blocks them, then stop.
- State the issue title to the user, then `scripts/tracker.sh label N add in-progress`.
- Branch: use the session's branch if it's a `claude/…` branch, otherwise create `issue-N-<slug>` from `origin/main`.
  In **fix mode**: `scripts/tracker.sh pr-for-issue N`, then fetch and check out that PR's head branch.
- Make sure dependencies are installed (`npm ci` if `package.json` exists and `node_modules` doesn't).
- Determine `BASE=$(git merge-base HEAD origin/main)`; reviewers diff against it.

## 2. Build: coder subagent

Spawn the `coder` agent with a brief like:
> Issue #N (read it with `scripts/tracker.sh view N`). Round 1. Spec: docs/SPEC.md. Write your report to
> .agent/N/coder-1.md and return a ≤10-line summary.

Fix mode: the brief points to the PR comments (`scripts/tracker.sh pr-view <pr>`) as the findings to address.

## 3. Check: reviewer and validator, in parallel

Spawn both **at the same time**, each with a fresh context:
- `reviewer`: "Issue #N, diff since BASE=<sha>. Report to .agent/N/review-<k>.md."
- `validator`: "Issue #N, round <k>. Report to .agent/N/validate-<k>.md, evidence to .agent/N/evidence/."

Each returns a verdict and a summary of ≤10 lines. Don't read the full reports unless a summary is unclear.

## 4. Triage and loop (max 2 fix rounds)

Collect every finding and sort it into one bucket:

| Finding | Decision |
|---|---|
| Validator FAIL (acceptance criterion or definition-of-done gate) | **fix now**: always |
| Reviewer `blocker` | **fix now** |
| Reviewer `should-fix` | fix now if it's in scope and cheap, otherwise a **follow-up issue** |
| Reviewer `nit` | **decision log** only |
| Anything needing a product/design decision | ask the user, or **needs-human** |

If there's anything to fix now, send the coder **one** combined fix brief that points to the findings
in the report files. Prefer **resuming the same coder** (SendMessage to its agent ID) while its token
usage is below ~120k, because it keeps its context and the cache. If it's above that, or resuming isn't
available, spawn a fresh `coder` with the pointers: issue, findings files, `git log BASE..HEAD`.
Then re-run step 3 (round k+1). The reviewer only needs the new commits.

**Stop conditions:**
- Validator PASS and no open blockers → go to step 5.
- Still failing after 2 fix rounds → open the PR as a **draft**, add the label `needs-human`,
  remove `in-progress`, and explain what's still failing and why. Never loop further, and never
  weaken a test or gate to get through.

## 5. Ship

The validator verdict must be **PASS** before a non-draft PR. This is non-negotiable (`docs/agents/definition-of-done.md`).

1. `git push -u origin <branch>`.
2. Evidence: `scripts/tracker.sh evidence N .agent/N/evidence` prints markdown image links.
3. If you have an artifact-publishing tool, publish the built app so the user can try it in the side panel,
   and add the link to the PR. Build a separate copy with relative paths for this (Vite:
   `npx vite build --base=./ --outDir .agent/N/preview`), because a sub-path `base` such as `/<repo>/` for
   GitHub Pages doesn't resolve in the side panel. Skip silently if you don't have the tool.
4. PR body from [references/pr-template.md](references/pr-template.md), containing `Closes #N`.
   `scripts/tracker.sh pr-create --head <branch> --title "<issue title> (#N)" --body-file .agent/N/pr.md`
5. Create follow-up issues (label `ready-for-agent` only if they're fully specified; otherwise no label).
6. Labels: `rm in-progress`, `add in-review`. Don't close the issue: merging the PR closes it.
7. **CI (mandatory, a definition-of-done gate):** CI starts only once the PR exists, and checks can show no data
   for a minute or two. Poll `scripts/tracker.sh checks <branch>` every 30 s for up to 10 min until every run has
   completed. Red → give the coder one fix round, push, and poll again. Still red, or no result after 10 min →
   mark the PR as draft, add `needs-human`, and say so in the report. Report CI as ✅ only when it's green.

## 6. Report to the user (≤12 lines)

PR link, artifact link, the acceptance-criteria table with verdicts, decisions they should look at
(accepted risks, deviations from the ticket), follow-up issues, and what to test by hand. End with:
"Merge when happy. Then `/implement` in a new session picks the next ticket."

## Rules

- One issue per run. Unrelated problems you notice become follow-up issues, not extra scope.
- Subagents never talk to the user; you do. A subagent question that only the user can answer → ask, then resume.
- Don't paste report contents into briefs; pass the paths.
