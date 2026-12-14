---
name: scaffold
description: Turn docs/PRD.md and docs/DESIGN.md (both merged on main) into the project's SPEC, ADRs, CLAUDE.md and a set of GitHub issues (vertical slices with acceptance criteria, verification steps, screen references and blocked-by edges), then open the "Project setup" PR. Use in a fresh session after the PRD and Design PRs are merged, or when the user says "scaffold", "set up the project", "create the tickets".
disable-model-invocation: true
---

# Scaffold

Input: **files only**: `docs/PRD.md`, `docs/DESIGN.md` and `docs/design/`, all on `main`. This runs in a
fresh session; the brainstorm and design conversations are not available, and don't need to be.
Output: one PR with the project docs, and GitHub issues ready for `/implement`.

**Don't re-interview.** The PRD's decision log answers the "why". You may ask the user only:
- the PRD's **Open questions** (one at a time, with your recommendation), before step 2;
- at the two checkpoints below;
- the tool for `/design review` (step 2), for a React web app;
- when the PRD and DESIGN.md contradict each other or themselves.

Everything else that's undecided is a technical choice: make it yourself and record it as an ADR.

Tickets go through `scripts/tracker.sh` only (see `docs/agents/tracker.md`). Never use `gh issue` or `gh pr`.

## 1. Read

`docs/PRD.md`, `docs/DESIGN.md`, `docs/agents/*.md`, `docs/coding-standards.md`, `CLAUDE.md`. Look at the
screenshots in `docs/design/screens/` (a few, with the Read tool) to understand the screens.

Stop and say what's missing if:
- there's no `docs/PRD.md` on `main` → `/brainstorm`, then merge its PR;
- the PRD has UX requirements (a UI project) but there's no `docs/DESIGN.md` → `/design`, then merge its PR.

## 2. Design → `docs/SPEC.md`

Write it from [references/spec-template.md](references/spec-template.md): modules and their interfaces,
data model, **test seams**, the verification strategy, deployment. UI modules follow the screens in
`docs/DESIGN.md`; reuse its screen names. No file paths or code beyond type
shapes, because those go stale.

**Checkpoint 1:** show the user the module map and the test seams (≤15 lines). Ask whether they match
their expectations, one question at a time if there's something to discuss. Seams decide where tests
live, so they need agreement.

**Tool for `/design review`** in a terminal (the web and the desktop app need none, they use artifacts and the browser pane). React in the browser: ask
after checkpoint 1, as its own question: "**Agentation** (recommended): you click elements in the running app and paste your
comments into Claude; adds one dev dependency and a few lines that only run in the dev server. Or **Playwright**: you draw
boxes on screenshots; adds nothing to the project." Any other web framework: Playwright, without asking; mention it in one
line. No web UI: none. Record it in the SPEC (Verification Strategy). Details: `.claude/skills/design/references/review-setup.md`.

Record each decision that was hard to make or would surprise a newcomer as an ADR:
`docs/adr/NNNN-<slug>.md` (Context / Decision / Consequences, ≤20 lines each).

## 3. Gap check, then tickets

Before drafting tickets, read the PRD stories, DESIGN.md states and SPEC together and look for gaps an
implementer would otherwise guess at: states nobody defined (empty, zero, a running/in-progress item meeting
delete or edit, boundaries, first use, after an error), rules that contradict each other, PRD vs DESIGN
conflicts, stories without a screen, and risks that no story covers. Present them as one list, each with your
recommended answer (≤10 items, no padding: none found is a fine result). The user decides; record the answers
in the PRD's decision log and the SPEC, so the tickets can state them as criteria.

Then draft tickets per [references/ticket-template.md](references/ticket-template.md):

- **Size tickets by the session budget, not by feature.** A ticket is as much as one `/implement` session
  can build, prove and get reviewed, which for current models is a whole milestone (often 10–30 criteria).
  Every ticket pays a fixed cost (cold start, evidence, one review, CI, a merge), so a small app gets
  **1–3 tickets**: typically one per milestone. Split further only when a part would clearly overflow one
  session, or when you want to use the app before the rest is built on top of it.
- **The first ticket starts with the walking skeleton** (fixed part in the ticket template): app shell,
  quality tooling, CI, deployment and the `verify-app` skill. It's Part 1 of the first ticket; it becomes a
  ticket of its own only in a large project. Nothing else starts before it's merged.
- A ticket with several **parts** (`### Part 1: …` under What to build and Acceptance criteria) is built and
  proven part by part, in order. Each part is a **vertical slice**: a path through every layer that the user
  can see. Prefactoring comes first.
- Every ticket has: what to build (user's view), acceptance criteria (`WHEN … THEN …`, observable),
  **how to verify** (what to drive in the app to prove each criterion), a **Blocked by** line, a **Design** line
  naming the DESIGN.md screens and states it builds, and a **Review** line (`full` or `light`, rule in the
  ticket template). Slice along the screens and flows in DESIGN.md.
- Acceptance criteria describe behaviour. Looks come from DESIGN.md, which is checked
  separately against its screenshots, so don't restate colours or layout in criteria.
- Block a ticket only on tickets that truly gate it, so independent slices can run in parallel sessions.
- Group into milestones, one per coherent user-visible step (the first includes the walking skeleton).

**Checkpoint 2:** present the breakdown as a numbered list (title, milestone, blocked by, one-line
deliverable) plus a Mermaid dependency graph. Ask: is the granularity right? Are the edges right? Should
any ticket be merged or split? Iterate until the user approves.

## 4. Project docs

- `CLAUDE.md`: fill in the project name, one-line purpose, glossary (domain terms from the PRD) and
  architecture pointers. Leave `## Commands` for the first ticket. Keep it under ~60 lines: only what an agent
  can't see from the code.
- `docs/coding-standards.md`: fill **Stack-specific** for the chosen stack.
- `docs/agents/project-gates.md`: the PRD's extra gates as a checklist (not in `definition-of-done.md`: that file
  belongs to the workflow, and so does everything listed in `.claude/workflow-files` without `note`. Don't edit those).
- `.claude/risk-paths`: one glob per line for the code whose mistakes are expensive (stored data, schema,
  import/export, migrations, date/time rules, auth), from the SPEC's module map, e.g. `src/store/*`,
  `src/domain/week*`. A ticket marked `light` whose diff touches one of them gets a full review anyway.
- `.claude/protected-paths-project`: the stack's own gate configs that `.claude/protected-paths` doesn't list (lint,
  types, tests, CI).
- `docs/PRD.md`: if the user answered Open questions, move them into the decision log.
- `README.md`: replace the template's how-to with a short project README (what it is, link to the PRD/SPEC/DESIGN,
  "How to work on this" pointing to the commands in `CLAUDE.md`, and a line saying it was created from
  ai-dev-workflow and is updated with `scripts/workflow.sh update`).
- `template-dev/`: delete it if it's there (`git rm -r template-dev`). It holds the workflow's own changelog and
  experiments, which "Use this template" copies along.

## 5. Publish

1. `scripts/tracker.sh ensure-labels`
2. `scripts/tracker.sh milestone "<title>"` for each milestone (note the numbers).
3. Create the issues **in dependency order** (blockers first), so each body can reference real numbers:
   write each body to a temp file, then
   `scripts/tracker.sh create --title "…" --body-file /tmp/t.md --label ready-for-agent --milestone <n>`.
   Then `scripts/tracker.sh block <n> <blockers…>` for native links.

## 6. Ship the setup PR

Commit everything (`docs: spec and tickets`), push the session branch, then:
`scripts/tracker.sh pr-create --head <branch> --title "Project setup: <name>" --body-file <file>`
(body: links to PRD/SPEC/DESIGN, the Mermaid dependency graph with the real issue numbers, the list of
created issues). The tickets are the plan: there's no separate plan file, so nothing goes stale.

Tell the user:
1. Review and merge the PR. Issue #1 assumes the docs are on `main`.
2. Do the human one-time steps from the PRD (e.g. enable GitHub Pages).
3. Start a **new** session and run `/implement`. It picks #1.
