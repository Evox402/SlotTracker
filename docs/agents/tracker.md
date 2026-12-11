# Issue tracker: GitHub (via REST)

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

## Switching to local markdown

If GitHub issues prove impractical, reimplement the same `tracker.sh` commands on top of
`tickets/NN-slug.md` files (lifecycle as a `Status:` line) and update this file. The skills only touch
tickets through `tracker.sh`, so they don't need to change.
