---
name: scaffold
description: Turn docs/PRD.md (and the brainstorm conversation) into the project's SPEC, ADRs, PLAN, CLAUDE.md and a set of GitHub issues (vertical slices with acceptance criteria, verification steps and blocked-by edges), then open the "Project setup" PR. Use right after /brainstorm, in the same session, or when the user says "scaffold", "set up the project", "create the tickets".
disable-model-invocation: true
---

# Scaffold

Input: `docs/PRD.md` + this conversation. Output: one PR with the design docs, and GitHub issues ready
for `/implement`. **Don't re-interview.** Only ask at the two checkpoints below, or when the PRD
contradicts itself.

Tickets go through `scripts/tracker.sh` only (see `docs/agents/tracker.md`). Never use `gh issue` or `gh pr`.

## 1. Read

`docs/PRD.md`, `docs/agents/*.md`, `docs/coding-standards.md`, `CLAUDE.md`. If no PRD exists, stop
and suggest `/brainstorm`. If `design-handoff/` exists (a claude.ai/design export), read it: UI decisions are already made.

## 2. Design → `docs/SPEC.md`

Write it from [references/spec-template.md](references/spec-template.md): modules and their interfaces,
data model, **test seams**, the verification strategy, deployment. No file paths or code beyond type
shapes, because those go stale.

**Checkpoint 1:** show the user the module map and the test seams (≤15 lines). Ask whether they match
their expectations, one question at a time if there's something to discuss. Seams decide where tests
live, so they need agreement.

Record each decision that was hard to make or would surprise a newcomer as an ADR:
`docs/adr/NNNN-<slug>.md` (Context / Decision / Consequences, ≤20 lines each).

## 3. Tickets

Draft tickets per [references/ticket-template.md](references/ticket-template.md):

- **#1 is always the walking skeleton** (fixed template in that file). It creates the app shell, the
  quality tooling, CI, deployment and the `verify-app` skill. Nothing else can start before it's merged.
- All other tickets are **vertical slices**: a thin path through every layer that the user can see.
  Each one fits in one fresh context window. Prefactoring comes first.
- Every ticket has: what to build (user's view), acceptance criteria (`WHEN … THEN …`, observable),
  **how to verify** (what the validator drives and checks), and a **Blocked by** line.
- Block a ticket only on tickets that truly gate it, so independent slices can run in parallel sessions.
- Group into milestones: `M1 Walking skeleton`, then one milestone per coherent user-visible step.

**Checkpoint 2:** present the breakdown as a numbered list (title, milestone, blocked by, one-line
deliverable) plus a Mermaid dependency graph. Ask: is the granularity right? Are the edges right? Should
any ticket be merged or split? Iterate until the user approves.

## 4. Project docs

- `docs/PLAN.md` from [references/plan-template.md](references/plan-template.md): milestones, graph,
  rationale. **No status**: status lives only in the issues.
- `CLAUDE.md`: fill in the project name, one-line purpose, glossary (domain terms from the PRD) and
  architecture pointers. Leave `## Commands` for ticket #1. Keep it under ~60 lines: only what an agent
  can't see from the code.
- `docs/coding-standards.md`: fill **Stack-specific** for the chosen stack.
- `docs/agents/definition-of-done.md`: append the PRD's extra gates under **Project-specific gates**.
- `README.md`: replace the template's how-to with a short project README (what it is, link to the PRD/SPEC/PLAN,
  "How to work on this" pointing to the commands in `CLAUDE.md`, and a line saying it was created from the
  cloud-dev-template).

## 5. Publish

1. `scripts/tracker.sh ensure-labels`
2. `scripts/tracker.sh milestone "<title>"` for each milestone (note the numbers).
3. Create the issues **in dependency order** (blockers first), so each body can reference real numbers:
   write each body to a temp file, then
   `scripts/tracker.sh create --title "…" --body-file /tmp/t.md --label ready-for-agent --milestone <n>`.
   Then `scripts/tracker.sh block <n> <blockers…>` for native links.
4. Update `docs/PLAN.md` with the real issue numbers.

## 6. Ship the setup PR

Commit everything (`docs: spec, plan and tickets`), push the session branch, then:
`scripts/tracker.sh pr-create --head <branch> --title "Project setup: <name>" --body-file <file>`
(body: links to PRD/SPEC/PLAN, the Mermaid graph, the list of created issues).

Tell the user:
1. Review and merge the PR. Issue #1 assumes the docs are on `main`.
2. Do the human one-time steps from the PRD (e.g. enable GitHub Pages).
3. Start a **new** session and run `/implement`. It picks #1.
