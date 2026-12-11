# PRD: <Project name>

## Overview
<2–3 sentences: what it is, who it's for, why it matters.>

## Problem & Users
<The pain today and how people cope. Who the users are, how technical, on which device, in which situation.>

## User Stories (MVP)
<Numbered. Each one has acceptance criteria that can be observed in the running app.>

1. As a <user>, I want <capability>, so that <benefit>.
   - WHEN <situation/action> THEN <observable result>
   - WHEN <edge case> THEN <observable result>

## Later / Never
- **Later** (valuable, not MVP): …
- **Never** (explicitly excluded): …

## Data
<What is stored, where, for how long; behaviour on data loss, reinstall, second device.>

## Tech Stack & Deployment
- Frontend:
- Persistence:
- Backend: none | …
- Integrations: none | …
- Deployment: <tier + URL pattern> — human one-time steps: …

## Non-functional Requirements
<Offline, performance budget, accessibility level, privacy, supported devices/browsers.>

## UX Requirements
<Input for `/design`, in words, no mockups. Omit for non-UI projects.>
- **Look and feel:** <mood, references liked/disliked, light/dark, brand colours>
- **Screens & flows:** <list of screens and how the user moves between them>
- **Interaction constraints:** <mobile-first, one-handed, touch/keyboard, animations that matter>
- **States:** <first run, empty, loading, error, offline: what the user must understand in each>
- **Existing material:** <links to claude.ai/design exports, sketches> | none

## Verification
- **Test seams:** <public boundaries where automated tests sit>
- **Behavioural proof:** <how the app is driven to prove each story: user flows, viewports, offline check, …>
- **Extra definition-of-done gates:** <project-specific gates beyond the template defaults>

## Risks
<1–3 risks, each with how/when it gets retired (e.g. a spike inside the first ticket).>

## Open Questions
<Only what the user agreed may wait: question, who decides, by when (/design, /scaffold, a ticket).
`/scaffold` may ask only these. "None" is the goal.>

## Decision Log
<Every decision that took discussion: decision, reason, options rejected. One line each.
`/design` and `/scaffold` read this instead of re-asking.>

## Success Criteria
<What makes the MVP a success, concretely.>
