---
name: brainstorm
description: Interview the user one question at a time to turn a new project idea into docs/PRD.md (users, stories, scope, tech stack, deployment, design, verification, definition of done). Use at the start of a new project created from this template, when the user says "brainstorm", "new project", "I want to build X". For features in an existing project use /feature instead.
disable-model-invocation: true
---

# Brainstorm

Goal: a shared understanding of what to build, written to `docs/PRD.md`, ready for `/scaffold`.
The conversation is the real output; the PRD is its record.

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
  (users → stories → scope → stack → deployment → details).
- Spend questions on the hard parts: edge cases, failure modes, data loss, offline behaviour,
  scope creep. Skip questions whose answer is obvious from earlier answers.
- If the user goes off on a tangent, follow it; it's a discussion, not a form.

Use [references/checklist.md](references/checklist.md) to track what's still open. Read
[references/tech-stack.md](references/tech-stack.md) before the stack/deployment questions.

## 3. Confirm

When the checklist is covered, summarise the shared understanding in ≤10 bullets and ask the user to
confirm or correct. Don't write anything before they confirm.

## 4. Write the PRD

Write `docs/PRD.md` from [references/prd-template.md](references/prd-template.md). Be concrete, with no
placeholders. Each MVP story gets acceptance criteria as `WHEN … THEN …`. They become the ticket
criteria the validator proves later, so each one must be observable in the running app.

Commit it (`docs: PRD for <project>`) on the session branch and push.

## 5. Hand off

Tell the user: review `docs/PRD.md`, then run `/scaffold` **in this same session**. The conversation
context is part of scaffold's input.
