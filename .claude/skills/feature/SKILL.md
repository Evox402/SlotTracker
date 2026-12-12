---
name: feature
description: Scope a new feature for an existing project built from this template, starting from a GitHub issue ("/feature #N") or a one-line idea. Interviews the user one question at a time against the current code, then writes the feature's change file and SPEC/DESIGN updates (repo), and turns the issue into a parent with ticket sub-issues — or, for a small feature, into the ticket itself. Use when the user says "new feature", "add X to the app", "/feature #N". Not for new projects (/brainstorm) and not for bugs (bug issue, then /implement #N).
disable-model-invocation: true
---

# Feature

`/brainstorm` + `/scaffold`, scoped to one feature. Same split as for a new project:
**knowledge goes into the repo** (change file, SPEC, DESIGN, ADRs), **work orders go into issues** (tickets).
The issue never receives the spec itself, only links to it.

Arguments: `#N` (an existing issue describing the feature) | `"<idea>"` (create that issue first, label
`feature`, body = the idea, then continue as `#N`).

## 1. Load context (facts are your job)

`scripts/tracker.sh view N`, `CLAUDE.md`, `docs/SPEC.md`, `docs/DESIGN.md`, the ADRs, the `verify-app`
feature map (`.claude/skills/verify-app/features/`) and `docs/changes/` (earlier features). Explore the
code the feature touches with an Explore subagent (module names, seams, constraints in ≤20 lines). Check
for overlapping open issues (`scripts/tracker.sh list`).

## 2. Interview: one question at a time

Same rules as `/brainstorm` (`.claude/skills/brainstorm/SKILL.md` §2): one question per message, always with
a recommended answer and its reason, dig into vague answers, never ask for facts you can look up. Cover:
- the problem and the user stories (including empty, error and first-use cases),
- how it fits the existing UX and data model; migration of stored data (a **one-way door**: be explicit),
- what's explicitly out of scope,
- the **test seams** (prefer existing ones) and how each story will be proven in the running app,
- extra definition-of-done gates, if any,
- whether it **adds or changes screens** (decides the design step).

Small features may need only 3–4 questions. Don't pad the interview.

## 3. Gap check, size and breakdown

First run the gap check from `/scaffold` §3 on the feature against the existing app: undefined states (empty,
zero, in-progress items meeting edit or delete), contradictions with existing rules, stories without a screen.
Ask about each with your recommendation (none found is fine). Then summarise in ≤8 bullets and propose one of:
- **Small**: fits in one `/implement` session, no screen changes, no SPEC-level decision. → one ticket.
- **Regular**: a change file plus 2+ tickets (and a design ticket if screens change).
Iterate until the user approves. Don't slice finer than needed: each ticket pays a fixed cost.

## 4a. Small feature: the issue becomes the ticket

Rewrite #N's body with the standard ticket template (`.claude/skills/scaffold/references/ticket-template.md`,
including its **Review** line),
keeping the user's original text under `## Original request`. `**Spec:**` points to the relevant
`docs/SPEC.md` section. Label `ready-for-agent`. No files change, no PR. Next step: `/implement #N`.

## 4b. Regular feature: change file, docs PR, sub-issues

1. **Change file** `docs/changes/<YYYY-MM-DD>-<slug>.md` from
   [references/change-template.md](references/change-template.md): the feature's PRD and its spec delta.
   It freezes at `status: done`; `docs/SPEC.md` stays the only living spec.
2. **Living docs:** update the affected `docs/SPEC.md` sections (modules, data model, seams). An ADR only if a
   decision deserves one. Leave `docs/DESIGN.md` to `/design`.
3. **Design ticket**, if screens change: title `Design: <feature>`, label `design` (never `ready-for-agent`, so
   `/implement` skips it), body = the UX requirements and a link to the change file. Done with `/design #M`.
4. **Tickets** in dependency order, standard template, labelled `ready-for-agent`, with
   `**Spec:** docs/changes/<file>.md` (+ SPEC sections) and `Part of #N` under the Blocked-by line. UI tickets
   are blocked by the design ticket. Then `scripts/tracker.sh sub-issue N <t>` and `scripts/tracker.sh block <t> <blockers…>`.
5. **Parent #N:** keep the user's text; add a `**Change:** docs/changes/<file>.md` line on top and a
   `## Tickets` list. `scripts/tracker.sh edit N --body-file …`. Don't label it `ready-for-agent`; it closes when
   its last ticket's PR is merged (the last ticket's PR also says `Closes #N`).
6. Commit the change file and doc updates, push, and open a **"Feature: <name>"** PR with
   `scripts/tracker.sh pr-create` (body: link to #N, the ticket list, a Mermaid graph if there are 3+ tickets).

Tell the user: merge the Feature PR first (the tickets point at its files), then in a new session `/design #M`
if there's a design ticket, otherwise `/implement`.
