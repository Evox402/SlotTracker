# PRD: SlotTracker

## Overview
SlotTracker is a single-user mobile PWA that fights decision fatigue and analysis paralysis. Once a week
the user commits to a number of time **slots** and assigns them to a few **categories**; during the week
they only choose *which category* to do next, from a list that shrinks as slots get done. It replaces a
hand-drawn A4 slot-tracking sheet.

## Problem & Users
**Pain:** with many hobbies and projects ("which game? read? work on the project?"), free time gets lost
choosing instead of doing. Today the user copes with a paper template: slot boxes to tick, coloured
category lists with a few items each, and rules ("max 3 slots per category", "only new slots when all are
ticked off").

**User:** one person (the owner), technical, using a phone (iOS or Android) in the evening or on free
days, opening the app when they have time and want to start something *now*. Occasionally a desktop
browser. No accounts, no other users.

## Glossary
- **Slot**: one committed block of time (default 60 min) tied to a category, not to a day.
- **Category**: a named, coloured area (e.g. "Single Player Games") with 0–5 items.
- **Item**: a reminder entry in a category (e.g. "Dark Souls"). Not tied to slots, not tracked.
- **Week**: Monday 00:00 to Sunday 23:59 local time.
- **Plan**: the number of slots per category for one week.
- **Lock**: a plan becomes locked when its first slot is started.
- **Running slot**: a started slot with a timer; ends with Done (counts) or Cancel (slot is given back).
- **Expired slot**: a planned slot not done when its week ends.
- **Bonus slot**: an extra slot added after every planned slot of the week is done.
- **Pace**: slots left vs. days left in the week.

## User Stories (MVP)

1. **First run.** As a new user, I want a short guided setup, so that I can use the app within a minute.
   - WHEN the app is opened with no categories THEN a setup screen "Create your categories" is shown instead of the home screen.
   - WHEN I add a category with a name and pick one of the 6 colours THEN it appears in the setup list with its colour.
   - WHEN at least one category exists and I tap "Next" THEN the plan screen for the current week opens.
   - WHEN I save the plan THEN the home screen is shown and setup is not shown again on later opens.

2. **Manage categories and items.** As a user, I want to keep a short list of categories and items, so that my choices stay limited.
   - WHEN I open the Categories tab THEN every category is shown with its colour, name, items and an "n/5" count.
   - WHEN a category has 5 items THEN the "Add item" field is hidden.
   - WHEN I add, rename or remove an item, or rename a category THEN the change is shown immediately and is still there after a reload (allowed anytime, also mid-week).
   - WHEN 6 categories exist THEN "New category" is disabled; each category has a distinct colour from the fixed palette of 6.
   - WHEN I try to delete a category that has open slots in the current locked week THEN deletion is refused with the message "Has open slots this week — delete after this week"; otherwise it is deleted after a confirm.

3. **Plan a week.** As a user, I want to set how many slots each category gets in under 30 seconds, so that the commitment is made once, calmly.
   - WHEN I open "Plan" for a week THEN last week's recap ("4 of 5 done · Games 2/2 · Project 0/1 · Reading 2/2") is shown, or no recap if there was no last week.
   - WHEN a previous week exists THEN the steppers are pre-filled with its plan, and "Same as last week" resets them to it.
   - WHEN I press "+" on a category already at the max (default 3) THEN the count stays at the max.
   - WHEN I tap "Plan N slots" THEN the home screen shows N slots for that week.
   - WHEN the current week has no plan and categories exist THEN the home screen shows "No plan for this week" with a "Plan this week" button.
   - WHEN today is Sunday THEN "Plan next week" is available and saves a plan for the following Monday–Sunday.
   - WHEN no slot of the week has been started THEN the plan can be edited; WHEN one has been started THEN the week's plan shows as locked and can't be edited.

4. **See the week at a glance (home).** As a user, I want to see if I'm on track and what's still open, so that I don't need to think about it.
   - WHEN the home screen is shown THEN the pace card displays "X slots left, Y days to go" (Y counts today) and "D of N done" with a matching progress bar.
   - WHEN a slot was completed on a day THEN the Mo–Su strip shows a dot in that category's colour on that day; today is highlighted.
   - WHEN categories have open slots THEN each is shown as a large tile in its colour with "n left" and its items; categories with none left are not tiles but appear as "Done" chips ("Games 2/2").
   - WHEN exactly one category has open slots THEN the heading reads "Only one left. No decision needed."
   - WHEN the week ends with open slots THEN they become expired: the new week starts empty (or with its saved plan) and the expired count appears in the next recap.

5. **Do a slot.** As a user, I want to start a slot with one tap and have a timer, so that starting is effortless.
   - WHEN I tap a category tile THEN a slot of that category starts immediately with the default length (60 min, setting) and the timer screen opens, showing a countdown, the category name in its colour, and its items.
   - WHEN I tap "+15" / "−15" on the timer screen THEN the slot length changes by 15 min (min 15, max 240) and the countdown updates.
   - WHEN the app is reloaded or reopened while a slot runs THEN the timer shows the correct remaining time (computed from the start time) and home shows a "<Category> running · mm:ss" bar instead of tiles.
   - WHEN the remaining time reaches 0 while the app is open THEN the device vibrates/plays a sound once and the timer continues as overtime ("+02:13", "Time's up · tap Done").
   - WHEN I tap "Done" THEN the slot counts as done for today: the tile's count drops, a dot appears on today in the strip, and pace updates.
   - WHEN I tap "Cancel · give slot back" THEN no slot is counted and the category's open count is unchanged.
   - WHEN a slot is running THEN no other slot can be started.
   - WHEN a slot started before the week ended is finished after it THEN it counts for the week it started in.

6. **Bonus slots.** As a user, I want to add extra slots after finishing everything, so that a good week isn't capped.
   - WHEN every planned slot of the current week is done THEN home shows "Week complete." and "Add bonus slot"; it is not shown before.
   - WHEN I tap "Add bonus slot" and pick any category THEN that category gets one more open slot this week (the per-category max does not apply) and appears as a tile again.

7. **Settings and backup.** As a user, I want to set defaults and back up my data, so that I don't lose it.
   - WHEN I change the default slot length or the max slots per category THEN new slots and new plans use the new value.
   - WHEN I tap "Export" THEN a JSON file containing all categories, items, plans and completed slots is downloaded.
   - WHEN I import that file on a fresh install THEN all categories, plans and the slot history are restored exactly; an invalid file shows an error and changes nothing.

## Later / Never
- **Later:** background notifications when a slot ends (needs a push backend); recurring tasks (gym etc.); a history/statistics page; German UI (strings kept in one module); multi-device sync; custom week start day.
- **Never:** habit tracking (the "Habits/Tracking" part of the paper template); multi-user or social features; tracking which item was done in a slot.

## Data
- Stored only on the device in IndexedDB (Dexie): settings, categories (name, colour, items, order), week plans (week start date → slots per category, bonus slots, locked flag), slot records (category, week, start time, length, end time, status done/cancelled), the running slot.
- Kept indefinitely (small). The app calls `navigator.storage.persist()` and suggests installing the app, to avoid Safari evicting data of non-installed sites.
- Data loss / reinstall / second device: no sync; the JSON export/import in Settings is the backup and migration path. The export carries a schema version.
- Week and day boundaries use the device's local time zone.

## Tech Stack & Deployment
- Frontend: Vite + React + TypeScript (strict) + Tailwind + shadcn/ui; React Router for the 3 tabs plus plan/timer/setup screens.
- Persistence: IndexedDB via Dexie; no localStorage except trivial flags.
- PWA: `vite-plugin-pwa` (manifest, icons, service worker, offline after first load).
- Backend: none.
- Integrations: none. No secrets.
- Tests: Vitest + Testing Library; Playwright for E2E and app verification.
- Deployment: static PWA on GitHub Pages at `https://evox402.github.io/SlotTracker/`, deployed by GitHub Actions on merge to `main`. Human one-time step: Settings → Pages → Source: GitHub Actions. Repo is public, so Pages is free.

## Non-functional Requirements
- **Offline:** after the first load every flow works without network.
- **Performance:** home screen interactive in < 2 s on a mid-range phone; JS bundle < 200 kB gzipped.
- **Accessibility:** WCAG 2.1 AA: no axe violations, text contrast ≥ 4.5:1 (category colours chosen to pass with white text), touch targets ≥ 44 px, real buttons and labels, usable with a screen reader.
- **Devices:** mobile-first (390×844 reference), works at desktop width; current Safari iOS, Chrome Android, desktop Chrome/Firefox/Safari.
- **Privacy:** no analytics, no network calls besides loading the app itself.
- **Theme:** light and dark follow the system setting. UI language English.

## Design Direction
Requirements above are the source of truth; the design is a reference for look and layout.
Chosen direction **E · Pace + Focus** from the brainstorm prototype canvas
(https://claude.ai/artifact/DmXcED2VvVRuhR2VkLBHFZ, board "E · Pace + Focus"); `/scaffold` commits the
prototype files and screenshots to `docs/design/`.
- Calm, minimal, Manrope type, cool light grey background (`#EEF2F7`) with navy ink (`#16233A`); dark variant on near-black (`#111214`). Colour is reserved for categories.
- **Home (Week tab):** header with week label and "Plan next week" (Sunday) → navy pace card → Mo–Su strip with category dots → "What now?" with full-width category tiles (name, "n left", items) → "Done" chips. Running slot replaces the tiles with a coloured "running" bar.
- **Timer:** ring countdown in the category colour, −15/+15, items as chips, big "Done", text button "Cancel · give slot back".
- **Plan:** last-week recap card, "Same as last week", one row per category with −/+ steppers, primary "Plan N slots".
- **Categories:** one card per category with items, remove (×) and an "Add item" field.
- **Settings:** default length, max per category, backup export/import.
- Bottom tab bar: Week · Categories · Settings. States: first-run setup, no plan, planned, running, week complete, Sunday (plan next week).

## Verification
- **Test seams:**
  - `domain` (pure functions): week boundaries, plan rules (max, lock, bonus), open/expired counts, pace, timer remaining/overtime from start time + now. Unit-tested with fixed dates.
  - `storage` (Dexie repository): CRUD, export/import round-trip, schema version. Tested with `fake-indexeddb`.
  - UI flows via Playwright with a controllable clock (`page.clock`).
- **Behavioural proof:** the validator drives the built app (preview server) at 390×844 and 1280×800: first-run setup → plan → start slot → ±15 → done → strip/pace update; cancel; one-left heading; week rollover and expiry (clock jump); bonus slot; plan lock; category limits; export/import round-trip.
- **Extra definition-of-done gates:**
  - Works offline: E2E reloads with the network offline after the first load and completes a slot.
  - Installable PWA: Lighthouse PWA/installability checks pass on the production build.
  - Accessibility AA: `@axe-core/playwright` reports no violations on every screen, light and dark.
  - Data survives reload: E2E reloads mid-flow (plan saved, slot running, items edited) and everything is still there, timer correct.

## Risks & Open Questions
1. **Safari storage eviction** of non-installed PWAs after ~7 days unused. Mitigation: `navigator.storage.persist()`, install hint, export reminder. Retired by checking persistence status in ticket #1's spike.
2. **Date/time correctness** (week rollover, DST, running slot across midnight Sunday). Mitigation: one pure date module with table tests incl. DST weeks; Playwright clock control for rollover.
3. **Timer alerts while backgrounded** are not possible without a backend. Accepted: alert only in foreground; documented in the UI ("rings while the app is open").

## Success Criteria
The owner replaces the paper sheet with the app for 4 consecutive weeks. Planning a week takes under 30 s, and starting a slot takes at most 2 taps from opening the app (1 tap on the tile once home is shown).
