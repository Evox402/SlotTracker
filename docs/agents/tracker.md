# Issue tracker

Two backends behind the same `scripts/tracker.sh` commands. `scripts/tracker.sh repo` says which one is active
(`$TRACKER`, else `.tracker`, else GitHub when `origin` points at GitHub, else local).

## GitHub (via REST)

Tickets are GitHub issues in this repo. **Always use `scripts/tracker.sh`.** Never use `gh issue …` or
`gh pr …`: in cloud sessions the GitHub proxy blocks GraphQL and those commands fail with 403.
Run `scripts/tracker.sh help` for all commands.

## Conventions

| Concept | Representation |
|---|---|
| Ticket | One issue. Body uses the ticket template in `.claude/skills/scaffold/references/ticket-template.md` |
| Dependencies | `**Blocked by:** #3, #5` line in the body (**source of truth**) + native links via `tracker.sh block` |
| Phase | GitHub milestone (`M1 Walking skeleton`, `M2 …`) |
| Feature | Parent issue labelled `feature` that links its change file (`docs/changes/…`); tickets are its sub-issues. A small feature's issue is the ticket itself |
| Done | PR with `Closes #N` merged into `main` (the issue closes automatically) |

## Labels (lifecycle)

`ready-for-agent` → `in-progress` (an `/implement` session works on it) → `in-review` (PR open) → closed by merge.
`needs-human`: a decision is needed or the fix loop gave up. `bug` / `feature`: type.
`design`: a feature's design sub-issue, done with `/design #N` (never in the frontier); its PR closes it.

**Frontier** = open + `ready-for-agent` + not `in-progress`/`in-review`/`needs-human` + all blockers closed.
`scripts/tracker.sh frontier` computes it.

## Issue comments

Only records, never conversation: the session started, a link to the PR, a summary of the evidence, and why the issue was escalated.
Discussion happens in sessions; the results land in issues.

## Local (files, no remote)

| Concept | Representation |
|---|---|
| Ticket | `docs/tickets/NN-<slug>.md`: `# NN: <title>`, a `**Status:**` line, then the same body as an issue |
| Labels | The `**Status:**` line, comma-separated (`ready-for-agent, in-progress`). `done`/`wontfix` = closed |
| Dependencies | The `**Blocked by:** #1` line, as on GitHub |
| Phase | The body's `**Milestone:**` line |
| PR | `docs/prs/<branch>.md`, committed on the ticket's branch: the same body as a GitHub PR |
| Evidence | `evidence/<N>/<commit>/` in the working folder (untracked); the PR file shows it with relative links |
| CI | None. The Stop hook runs the gates; `tracker.sh checks` says so |
| Done | You merge the branch into `main`. A ticket `in-review` whose PR file is on the current branch counts as closed, so merging closes it, as on GitHub. `tracker.sh sync` (run by `/implement` on `main`) then sets it to `done` |
| Comments | Appended under `## Comments` in the ticket file. Write review comments there for `/implement #N fix` |

Every write commits only the touched file on the current branch, so ticket state travels with merges.
