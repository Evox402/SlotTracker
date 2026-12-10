# Design reference

The look and layout target for SlotTracker. **`docs/PRD.md` is the source of truth for behaviour.** Where this
prototype and the PRD disagree, the PRD wins. For example, the prototype has no first-run setup, no "No plan" state
and no bonus category choice.

Chosen direction: **E · Pace + Focus** (`prototype/Mix.dc.html`). It was made during the brainstorm on the
design canvas: https://claude.ai/artifact/DmXcED2VvVRuhR2VkLBHFZ (board "E · Pace + Focus").

## Screens (direction E, 390×844)

| Screen | File | Notes |
|---|---|---|
| Week (home) | `screens/1-home.png` | Pace card → Mo–Su strip (dot per done slot, today highlighted) → "What now?" tiles, one per category with open slots → "Done" chips |
| Timer | `screens/2-timer.png` | Ring in category colour, −15/+15, items as chips, Done, "Cancel · give slot back" (the "demo: +15 min" button is prototype-only) |
| Week, slot running | `screens/3-home-running.png` | Tiles are replaced by the "<Category> running · mm:ss" bar |
| Plan | `screens/4-plan.png` | Last-week recap, "Same as last week", −/+ per category, "Plan N slots" |
| Categories | `screens/5-categories.png` | Card per category, items with ×, "Add item" (hidden at 5/5) |
| Settings | `screens/6-settings.png` | Default length, max per category, week start, theme, backup |

## Tokens (light / dark)
- Font: Manrope 400–800.
- Background `#EEF2F7` / `#111214` · ink `#16233A` / `#F2F2F4` · muted `#4E5B70` / `#A3A3AA` · card `#FFFFFF` / `#1E2024` · line `#DCE2EA` / `#33363C` · pace card `#16233A` / `#1E2A40`.
- Category colours (white text passes AA): blue `#2F66D0`, green `#237A4B`, amber `#8F5E0F`. The other three of the
  palette of 6 (red, purple, teal) are picked in ticket #1 with the same rule: ≥ 4.5:1 against white.
- Radii: tiles and cards 18–22 px, buttons 14–32 px. Touch targets ≥ 44 px. Primary actions 60–64 px tall.

## Files
- `screens/*.png`: screenshots of direction E, made from the prototype.
- `prototype/*.dc.html` + `canvas.json`: the canvas source. They need the design canvas's runtime, so they don't
  open on their own in a browser. Read them for structure, spacing and exact values. `Mix.dc.html` is E. The others are
  discarded alternatives: A `Main` (calm minimal), B `Paper*` (looks like the A4 sheet), C `Focus*` (dark, home is the
  choice), D `Pace*` (pace dashboard + pick sheet).
