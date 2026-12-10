# <Project name>

<One-line purpose. Filled by /scaffold.>

## Commands
<Filled by ticket #1: dev, check, build, test:e2e, preview. Verification: the `verify-app` skill.>

## Architecture
See `docs/SPEC.md` (design at setup, frozen) and `docs/adr/` (decisions since). Key modules:
<filled by /scaffold>

## Glossary
<Domain terms from the PRD: one line each. Use them in code, tests, issues and PRs.>

## Workflow
- Tickets are GitHub issues. **Use `scripts/tracker.sh` for all issue/PR work** (`gh issue`/`gh pr` fail in
  cloud sessions because GraphQL is blocked). Conventions: `docs/agents/tracker.md`.
- `/brainstorm` → `/scaffold` (new project) · `/feature` (new feature) · `/implement [#N]` (one ticket → PR).
- Done means passing `docs/agents/definition-of-done.md`: test-first, every acceptance criterion proven in the
  running app with evidence, review triaged. No gate is optional.
- Repo creation, default branch, Pages and secrets are human steps; agents can't change repo settings.

## Gotchas
<Things an agent got wrong twice. Prefer turning them into a lint rule, test or hook and deleting the line.>
