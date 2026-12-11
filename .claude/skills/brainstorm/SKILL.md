---
name: brainstorm
description: Interview the user one question at a time to turn a new project idea into docs/PRD.md (users, stories, scope, tech stack, deployment, UX requirements, verification, definition of done), then open the "PRD" PR. Use at the start of a new project created from this template, when the user says "brainstorm", "new project", "I want to build X". For features in an existing project use /feature instead.
disable-model-invocation: true
---

# Brainstorm

Goal: a shared understanding of what to build, written to `docs/PRD.md`, ready for `/design` and
`/scaffold`. The conversation is the real output; the PRD is its record, and **the only thing later
sessions get**: `/design` and `/scaffold` run in fresh sessions and must not have to re-interview.

**Text only.** No mockups, artifacts, prototypes or code here, even when the user mentions the UI or
artifacts. Capture what the UI must do and feel like as UX requirements; the visual design is the next
step (`/design`), in its own session with its own context. If the user asks for a mockup now, say so
and note their wishes for `/design`.

## 1. Seed

Read the user's prompt (`$ARGUMENTS`) and anything already in `docs/`. If `docs/PRD.md` exists and code
exists beyond the template, stop and suggest `/feature`. Mine the seed for facts before asking anything.

## 2. Interview: one question at a time

- **Exactly one question per message.** The user wants to be able to discuss, push back and ask
  follow-up questions. Prefer the AskUserQuestion tool (options + "Other") for questions with clear
  choices. For open questions and discussions, use plain text.
- **Every question carries your recommended answer and a one-line reason.** "Yes" must accept it.
- **Facts are your job, decisions are the user's.** Anything you can look up (library support,
  browser APIs, hosting limits, what the template already provides) you look up yourself. Use a
  subagent for research that needs more than a couple of lookups. Never ask the user for a fact.
- **Dig into vague answers immediately** on the same thread; don't move on with an ambiguity.
- **Walk the decision tree, not a list:** settle the decisions that others depend on first
  (users → stories → scope → stack → deployment → UX requirements → verification). Follow this order.
- Spend questions on the hard parts: edge cases, failure modes, data loss, offline behaviour,
  scope creep. Skip questions whose answer is obvious from earlier answers.
- If the user goes off on a tangent, follow it; it's a discussion, not a form.

Use [references/checklist.md](references/checklist.md) to track what's still open. Read
[references/tech-stack.md](references/tech-stack.md) before the stack/deployment questions.

## 3. Confirm

**Don't move on while a checklist item is open.** Each one ends as a decision, an explicit "out of
scope", or an entry under **Open questions** that the user agreed may wait (with who answers it and
when). Then summarise the shared understanding in ≤10 bullets and ask the user to
confirm or correct. Don't write anything before they confirm.

## 4. Write the PRD

Write `docs/PRD.md` from [references/prd-template.md](references/prd-template.md). Be concrete, with no
placeholders. Each MVP story gets acceptance criteria as `WHEN … THEN …`. They become the ticket
criteria that are proven with evidence later, so each one must be observable in the running app.

Fill the **Decision log** from the conversation: every decision that took discussion, with the reason
and the options rejected. This is what a fresh session would otherwise ask again.

## 5. Ship the PR

Commit (`docs: PRD for <project>`) on the session branch, push, then
`scripts/tracker.sh pr-create --head <branch> --title "PRD: <project>" --body-file <file>`
(body: the ≤10-bullet summary, the open questions, a link to `docs/PRD.md`).

Tell the user: review and merge the PR, then start a **new** session and run `/design` (projects with a
UI) or `/scaffold` (no UI).
