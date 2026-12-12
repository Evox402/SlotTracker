# Project-specific gates

Part of the Definition of Done (`definition-of-done.md`), mandatory like the rest.

- [ ] **Works offline:** after the first load, an E2E test switches the network off, reloads, and completes the ticket's main flow.
- [ ] **Installable PWA:** manifest valid, service worker registered, Lighthouse installability passes on the production build (`base` `/SlotTracker/`).
- [ ] **Accessibility AA:** `@axe-core/playwright` reports no violations on every screen the ticket touches, in light **and** dark. Touch targets ≥ 44 px.
- [ ] **Data survives reload:** an E2E test reloads mid-flow, and everything the ticket stores (and a running timer's remaining time) is still correct.
- [ ] **Time is controlled:** time-dependent criteria are proven with an injected clock (unit) and `page.clock` (E2E), never with real waits.
- [ ] **Budget:** JS bundle ≤ 200 kB gzipped (`npm run build` output).
