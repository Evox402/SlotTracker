# SPEC: <Project name>

> Design at project setup. Frozen after the MVP: later decisions go to `docs/adr/`. Living behaviour
> is documented by the tests and the `verify-app` feature map, not by this file.

## Summary
<What is being built, in 3 sentences, referencing docs/PRD.md.>

## Architecture
<Mermaid diagram or short tree of the modules and how data flows between them.>

## Screens → Modules
<Which module renders each DESIGN.md screen. Omit for non-UI projects.>

## Modules
<Per module: responsibility, public interface (type shapes OK), what it hides. Prefer few deep modules.>

| Module | Responsibility | Interface |
|---|---|---|

## Data Model
<Entities, fields, persistence location, schema versioning/migration approach.>

## Test Seams
<The agreed public boundaries tests sit at, and what each one catches and misses. Fewer, higher seams are better.>

| Seam | Tested with | Catches | Misses |
|---|---|---|---|

## Verification Strategy
- Automated gates: `npm run check`, `npm run build`, `npm run test:e2e`, CI.
- Behavioural proof: <how the implementer drives the app per acceptance criterion via verify-app: viewports, offline, install>.
- Tool for `/design review` (local sessions only): <Agentation | Playwright | none, no web UI>.
- Project-specific done gates: <copied into docs/agents/project-gates.md>.

## Deployment
<Target, URL, how a merge to main reaches users, human one-time steps.>

## Decisions
<Links to ADRs created during scaffold.>
