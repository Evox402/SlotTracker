---
name: implement
description: Implement one ticket end to end in this session. Picks the issue (given "#N", or the next one in the frontier), builds it test-first, proves every acceptance criterion with evidence, gets one fresh-context review from the reviewer subagent, and opens a PR that closes the issue. Also handles "#N fix" to address review comments on an existing PR. Use when the user says "implement", "next ticket", "work on #N", "fix the PR comments".
disable-model-invocation: true
---

# Implement

You build the ticket yourself, in this session: no coder or validator subagents. The only subagent is the
`reviewer`, which judges the finished work once with fresh eyes. You prove your own work with gates and
evidence; the Stop hook and CI re-run the gates, so a claim you can't back up won't get through.

Arguments: `#N` | *(empty: next frontier issue)* | `#N fix` (address review comments on its open PR).

All issue/PR access goes through `scripts/tracker.sh` (`docs/agents/tracker.md`).
Run artifacts go to `.agent/<N>/` (gitignored): `evidence/`, `criteria.md`, `review.md`, `rereview.md`,
`progress.md`, `proof.md`, `pr.md`. `scripts/tracker.sh proof` uploads the evidence and both reviews next to
each other, so they outlive the session.

## 1. Select and claim

- `#N` given: `scripts/tracker.sh view N`. Check each **Blocked by** issue is closed; if not, stop and say which one.
  If it's labelled `design`, stop: design issues are done with `/design #N`.
- No argument: `scripts/tracker.sh frontier` and take the first. Empty frontier: report the open issues and what
  blocks them, then stop.
- State the issue title, then `scripts/tracker.sh label N add in-progress`.
- Branch: use the session's branch if it's a `claude/…` branch, otherwise create `issue-N-<slug>` from `origin/main`.
  **Fix mode:** `scripts/tracker.sh pr-for-issue N`, check out that PR's head branch, and read the comments with
  `scripts/tracker.sh pr-view <pr>`: they are the work list. Then continue at step 2 with only those.
- `mkdir -p .agent/N/evidence && echo N > .agent/current` (the Stop hook runs the gates while this file exists).
- Record the base commit before your first commit: `git rev-parse HEAD > .agent/N/base` (a new session's
  branch starts at main). **Fix mode:** the branch already has commits, so
  `git fetch -q --unshallow origin 2>/dev/null; git fetch -q origin main; git merge-base HEAD origin/main > .agent/N/base`.
  Don't compute it later with `merge-base` in a fresh cloud clone: it is shallow and returns the wrong commit.
  BASE below means `$(cat .agent/N/base)`; `git log --oneline BASE..HEAD` must list only this ticket's commits.

## 2. Read (only what the ticket needs)

1. The issue, `CLAUDE.md`, the `docs/SPEC.md` sections it links to, and relevant ADRs in `docs/adr/`.
   Explore only the code the ticket touches.
2. **UI tickets:** the DESIGN.md screens named in the **Design** line, their screenshots in
   `docs/design/screens/` (the visual target), and for exact structure and values the screen's source in
   `docs/design/source/`. Match layout, tokens, states and interactions; use theme tokens, never hard-coded
   values. Rebuild it in the app's stack; don't paste the source's markup or JS.
3. The **test seams** for this ticket from `docs/SPEC.md`. Tests go only at agreed seams. A new seam: choose
   the highest possible one and note it for the PR.

## 3. Build: red → green, one slice at a time

- **Tickets with parts** (`### Part 1: …`): build and prove them in order. A part is finished when its tests
  are green, its criteria have evidence and their rows in `.agent/N/criteria.md` are filled (step 4 format),
  and it is committed as `feat: part K <name> (#N)`. Only then start the next part. At each boundary append
  3 lines to `.agent/N/progress.md` (done, decisions, next) and from then on work from that note and the
  code, not from re-reading what you already built: it keeps the session small.
- One failing test for the next behaviour → see it fail → minimum code to pass → repeat. Not all tests up front.
- **Bug tickets:** first a test that reproduces the bug and fails, then the fix.
- Tests check behaviour through public interfaces, with expected values from the ticket or spec, not recomputed
  the way the code does. Mock only at system boundaries.
- Run typecheck and the relevant test file often. UI behaviour also gets a Playwright e2e test for the main flow.
- User-facing behaviour changed → update or add its file in `.claude/skills/verify-app/features/`.
- **Walking skeleton (first ticket):** port DESIGN.md's Tokens table into the app theme (same names and values), and create the
  `verify-app` skill per [references/verify-app-template.md](references/verify-app-template.md).
- Commit as you go: `feat: … (#N)`.

**Never:** skip, delete, weaken or `.only`/`.skip` a test; turn off a lint rule; use `any` or `@ts-ignore` to
silence types; widen scope (unrelated problems become follow-up issues). Context getting tight (well past half
the window) → commit, write `.agent/N/handoff.md` (done, left, next step) and ship what you have with
`needs-human` (step 6).

## 4. Prove it

1. Gates: `npm run check`, `npm run build`, `npm run test:e2e`. All green before you continue.
2. Evidence, via the `verify-app` skill (launch → doctor → drive → cleanup):
   - **every** acceptance criterion, driven the way a user would, at every viewport in `docs/DESIGN.md` →
     Source & viewports. Name files after the criterion: `ac1-mobile.png`. Non-UI criteria: command output or
     test name instead of a screenshot.
   - **Design conformance** (tickets with a Design line): each named screen and state next to
     `docs/design/screens/<screen>[-<state>]-<viewport>.png`. Open both images and compare layout, element order,
     content, tokens and states. Fix what differs, or note the deviation with its reason.
   - Open at least one screenshot per criterion with the Read tool and confirm it shows what the criterion claims.
   - Console errors and failed requests during the flows: must be none.
3. Write `.agent/N/criteria.md`: one table row per acceptance criterion of the issue, in the issue's order,
   criterion text copied from the issue (escape `|` as `\|`). Then a `## Deviations` list.
   ```
   | # | Criterion | Verdict | Evidence |
   |---|---|---|---|
   | P1.1 | WHEN … THEN … | PASS | p1-ac1-mobile.png, p1-ac1-after-reload-mobile.png |
   | P1.3 | WHEN `npm run check` runs THEN … | PASS | test: domain/week.test.ts (12 tests) |
   ```
   Verdict: `PASS`, `FAIL` or `N/A` (with the reason in the Evidence cell). Evidence: items separated by `;`.
   An item is a file in `.agent/N/evidence/` (several files may share one item, comma-separated), or
   `test: <file> > <name>` / `cmd: <command>` for non-UI proof.
   `scripts/tracker.sh proof` checks this file, so the format is not optional.

A criterion you can't prove is not done: fix it, or it goes to the PR as FAIL with `needs-human`.

## 5. Review: one fresh pass

Spawn the `reviewer` subagent in the **foreground** (never `run_in_background`) and wait for it. Don't push,
open the PR or change code while it runs:
> Issue #N. Diff since BASE=<sha>. Evidence: .agent/N/criteria.md and .agent/N/evidence/. Report to .agent/N/review.md.

It returns a verdict and counts in a few lines; read `.agent/N/review.md` for the findings you act on.

| Finding | Decision |
|---|---|
| `blocker` | **fix now** |
| `should-fix` | fix now if in scope and cheap, otherwise a **follow-up issue** |
| `nit` | decision log only |
| needs a product/design decision | ask the user, or `needs-human` |

After fixing: re-run the gates and the evidence for the affected criteria, and update `criteria.md`.
**Any blocker → one re-review**, always (it's cheap: it only reads the fix commits). Spawn the reviewer again
in the foreground: "Issue #N. Review only <sha>..HEAD and whether the blockers in .agent/N/review.md are
resolved. Report to .agent/N/rereview.md." No second full review. Still blocked → ship with `needs-human`.
Never loop further, never weaken a test or gate.

## 6. Ship

1. `git push -u origin <branch>`.
2. `scripts/tracker.sh proof N`. It checks that `criteria.md` has a row for every acceptance criterion of
   the issue, that each has a verdict and existing evidence, that `review.md` exists, and that a review with
   blockers has a `rereview.md` without blockers. Then it uploads evidence, criteria and reviews and writes
   `.agent/N/proof.md`, the PR's whole **Acceptance criteria** section. A check fails → fix it. If it can't be
   fixed: `scripts/tracker.sh proof N --needs-human` puts the failures at the top of the section, and the PR
   gets `needs-human`.
3. Optional, UI tickets only: if you have an artifact-publishing tool, publish a relative-path build
   (Vite: `npx vite build --base=./ --outDir .agent/N/preview`) so the user can try it in the side panel, and
   link it. Skip silently without the tool.
4. PR body from [references/pr-template.md](references/pr-template.md), with `Closes #N`, `CI: running` and
   `.agent/N/proof.md` pasted in unchanged (`pr-create` and `pr-edit` refuse a body without it).
   `scripts/tracker.sh pr-create --head <branch> --title "<issue title> (#N)" --body-file .agent/N/pr.md`
5. **CI (a definition-of-done gate):** poll `scripts/tracker.sh checks <branch>` every 30 s, up to 10 min, until
   every run has completed (no data for the first minute is normal). Red → one fix round, push, poll again.
   Then put the real result in the body (`CI: ✅ green` or `CI: ❌ <job>`) and
   `scripts/tracker.sh pr-edit <pr> --body-file .agent/N/pr.md`. Still red or no result → `needs-human`.
6. Follow-up issues (`ready-for-agent` only if fully specified). Labels: `rm in-progress`, then `add in-review`,
   or `add needs-human` if anything failed. Don't close the issue: merging the PR closes it.
7. `rm .agent/current`.

## 7. Report to the user (≤12 lines)

PR link, artifact link, the criteria with verdicts, decisions to look at (accepted risks, deviations), follow-up
issues, what to try by hand. End with: "Merge when happy. Then `/implement` in a new session picks the next ticket."

## Rules

- One issue per run.
- The reviewer never talks to the user; you do.
