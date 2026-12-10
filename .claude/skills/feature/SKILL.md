---
name: feature
description: Scope a new feature for an existing project built from this template — interview the user one question at a time against the current code, then publish a parent feature issue plus vertical-slice ticket issues (acceptance criteria, verification, blocked-by) for /implement. Use when the user says "new feature", "add X to the app", "let's build X". Not for new projects (/brainstorm) and not for bugs (file a bug issue, then /implement #N).
disable-model-invocation: true
---

# Feature

`/brainstorm` and `/scaffold` combined, scoped to one feature in an existing app. Output: GitHub issues,
plus an ADR only if a decision deserves one. No PRD/SPEC files: the parent issue is the feature brief.

## 1. Load context (facts are your job)

Read `CLAUDE.md`, `docs/PLAN.md`, the `verify-app` feature map (`.claude/skills/verify-app/features/`),
and the ADRs. Explore the code the feature will touch with an Explore subagent, which reports module names,
seams and constraints in ≤20 lines. Check for open issues that overlap (`scripts/tracker.sh list`).

## 2. Interview: one question at a time

Same rules as `/brainstorm` (read `.claude/skills/brainstorm/SKILL.md` §2): one question per message,
always with a recommended answer and its reason, dig into vague answers, never ask for facts you can
look up. Cover:
- the problem and the user stories (including empty/error/first-use cases),
- how it fits the existing UX and data model; migration of stored data (a **one-way door**: be explicit),
- what's explicitly out of scope,
- the **test seams** (prefer existing ones) and how the validator will prove each story,
- extra definition-of-done gates, if any,
- whether it **adds or changes screens** (decides the design step below).

Small features may need only 3–4 questions. Don't pad the interview.

## 3. Confirm

Summarise in ≤8 bullets, plus the proposed ticket breakdown (title, blocked by, one-line deliverable).
Iterate until the user approves both. A feature that fits in one context window is **one ticket**.

## 4. Publish

1. Parent issue, labelled `feature`, with this body: Problem, User stories, Decisions, Test seams,
   Out of scope. Create it with `scripts/tracker.sh create … --label feature`.
2. **Design sub-issue**, if the feature adds or changes screens: title `Design: <feature>`, label
   `design` (not `ready-for-agent`, so `/implement` never picks it), body = the UX requirements from the
   interview. Every UI ticket of the feature is blocked by it. It's done with `/design #N`, which updates
   `docs/DESIGN.md`, the design source and the screenshots, and closes it via its PR.
3. Tickets in dependency order, using the standard template in
   `.claude/skills/scaffold/references/ticket-template.md`, labelled `ready-for-agent`, with
   `**Spec:** #<parent>` in place of a SPEC section. Then `scripts/tracker.sh sub-issue <parent> <n>` and
   `scripts/tracker.sh block <n> <blockers…>`.
4. If a decision deserves an ADR, or `docs/PLAN.md` should list the new milestone: commit those docs and open a
   small docs PR via `scripts/tracker.sh pr-create`. Otherwise, change no files.

Tell the user the issue numbers and the next step in a new session: `/design #N` first if there's a design
issue, otherwise `/implement` (or `/implement #N`).
