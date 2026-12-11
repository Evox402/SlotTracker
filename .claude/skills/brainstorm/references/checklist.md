# Brainstorm completeness checklist

Use this to track coverage, not as a script. An item is done when there's a decision, an explicit
"out of scope", or an agreed entry under Open questions. `/scaffold` may only ask about Open questions,
so anything left implicit here will be guessed later.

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
- [ ] **Risks**: the 1–3 things most likely to go wrong or be unknown. Can a tiny spike in the first ticket retire them?

## UX requirements (UI projects; input for `/design`, no mockups here)
- [ ] **Look and feel**: mood in a few words, reference apps the user likes (and dislikes), light/dark, brand colours if any.
- [ ] **Screens and flows**: the screens the stories need and how the user moves between them, as a list.
- [ ] **Interaction constraints**: mobile-first or not, one-handed use, touch vs keyboard, animations that matter.
- [ ] **States** the user must understand: first run, empty, loading, error, offline.
- [ ] Existing material for `/design`: a claude.ai/design export, sketches, screenshots (link them).

## Verification (mandatory)
- [ ] **How will we prove each story works?** Every MVP acceptance criterion must be observable in the
      running app: something an agent can click, see, or measure.
- [ ] **Test seams**: the public boundaries where automated tests will sit (e.g. the storage module, the
      reducer, the UI flow). Fewer, higher seams are better.
- [ ] **Project-specific definition-of-done gates** beyond the template defaults (e.g. Lighthouse PWA
      installable, works offline after first load, a11y AA).
- [ ] **Success criteria**: what makes the MVP a success for the user, in a sentence or two.
