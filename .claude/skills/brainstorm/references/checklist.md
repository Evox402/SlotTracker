# Brainstorm completeness checklist

Use this to track coverage, not as a script. An item is done when there's a decision or an explicit "out of scope".

## Product
- [ ] **Problem**: what hurts today, and how people cope without the app.
- [ ] **Users**: who they are, how technical, on which device, in which situation they open the app.
- [ ] **User stories**: `As a <user>, I want <capability>, so that <benefit>`. Cover the main journey
      end to end, plus the first-run, empty, error and returning-user cases.
- [ ] **MVP cut**: 3–6 must-have stories. Everything else is listed as *later* or *never*.
- [ ] **Data**: what is stored, where, for how long. What happens on data loss, reinstall, or a second device?

## Technical
- [ ] **Stack**: defaults from `tech-stack.md`, unless a requirement forces otherwise.
- [ ] **Deployment**: where it runs and how the user gets updates. Who sets up hosting (often a one-time human step).
- [ ] **Integrations**: external APIs, auth, keys. Where secrets live (never in the repo).
- [ ] **Non-functional**: offline, performance budget, accessibility level, privacy, supported browsers/devices.
- [ ] **Risks**: the 1–3 things most likely to go wrong or be unknown. Can a tiny spike in ticket #1 retire them?

## Design (UI projects)
- [ ] Look and feel, reference apps, light/dark, mobile-first or not.
- [ ] Screens and key interactions; states per screen (loading, empty, error, populated).
- [ ] Optional: design in claude.ai/design first, then hand the bundle to `/scaffold`.

## Verification (mandatory)
- [ ] **How will we prove each story works?** Every MVP acceptance criterion must be observable in the
      running app: something the validator can click, see, or measure.
- [ ] **Test seams**: the public boundaries where automated tests will sit (e.g. the storage module, the
      reducer, the UI flow). Fewer, higher seams are better.
- [ ] **Project-specific definition-of-done gates** beyond the template defaults (e.g. Lighthouse PWA
      installable, works offline after first load, a11y AA).
- [ ] **Success criteria**: what makes the MVP a success for the user, in a sentence or two.
