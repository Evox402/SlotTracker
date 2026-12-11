# DESIGN: SlotTracker

> The agreed UI. The prototype in `docs/design/source/` is the visual reference; this file is the
> contract the validator checks screenshots against. Features update it via `/design #N`.
> `docs/PRD.md` wins where it and the prototype differ.

## Direction
**E · Pace + Focus**: calm and minimal, with colour reserved for categories. Home answers two questions in order:
"am I on track?" (a navy pace card plus a Mo–Su strip) and "what now?" (big category tiles, where **one tap starts a slot**).
This fits the goal of making the daily decision as small as possible.

Rejected directions (prototype files kept as an archive):
- A · Calm minimal (`Main`): fine, but needs an extra "Start a slot" step.
- B · Paper (`Paper*`): charming, but busy on a phone.
- C · Focus dark (`Focus*`): its one-tap tiles were adopted, but it gives no overview.
- D · Pace (`Pace*`): its overview was adopted, but its bottom-sheet pick costs a tap.

**Prototype:** `docs/design/source/Mix.dc.html`, on the claude.ai design canvas
(https://claude.ai/artifact/DmXcED2VvVRuhR2VkLBHFZ, board "E · Pace + Focus", press Play). The `.dc.html` files
need the canvas runtime and don't open standalone in a browser. Read them for structure and exact values; the
screenshots in `docs/design/screens/` show how they render. To click through it from a cloud session, use the
`anthropic-skills:artifact-emulator` skill on that artifact (needs the claude.ai artifacts connector); otherwise use the screenshots.

## Source & viewports
- **Design source:** `docs/design/source/` (claude.ai Design canvas files; `Mix.dc.html` is direction E). They need the
  canvas runtime: read them for structure and exact values; the screenshots show how they render.
- **Live design:** the canvas linked above. Open it with the `artifact-emulator` skill to click through a flow, if this
  session has it. The screenshots are the reference either way.
- **Viewports:** mobile 390×844 only (phone app, PRD). Screenshots, e2e tests and the validator use exactly this.
  States marked "none (prototype only)" have no screenshot; for them, the description in words is the reference.

## Tokens
The prototype keeps these in its theme object (`t` in `Mix.dc.html`). Ticket #14 (Part 1) ports them into the Tailwind theme
under these names.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--color-bg` | `#EEF2F7` | `#111214` | page background |
| `--color-ink` | `#16233A` | `#F2F2F4` | text, primary dark buttons (Done, Add) |
| `--color-muted` | `#4E5B70` | `#A3A3AA` | secondary text, inactive tabs |
| `--color-card` | `#FFFFFF` | `#1E2024` | cards, chips, day cells, tab bar |
| `--color-line` | `#DCE2EA` | `#33363C` | borders, dividers, stepper outlines, ring track |
| `--color-pace` | `#16233A` | `#1E2A40` | pace card background (text `#FFFFFF`, sub-text `#C9D3E3`) |
| `--color-pace-bar` | `#7FB2FF` | `#7FB2FF` | pace progress fill (track `#2C3B55`) |
| `--color-primary` | `#2F66D0` | `#2F66D0` | main call to action ("Plan N slots") |
| `--cat-blue` | `#2F66D0` | same | category colour |
| `--cat-green` | `#237A4B` | same | category colour |
| `--cat-amber` | `#8F5E0F` | same | category colour |
| `--cat-red`, `--cat-purple`, `--cat-teal` | picked in #14 | same | category colours, each ≥ 4.5:1 with white text |
| `--font` | Manrope 400/600/700/800, bundled | | all text |
| `--font-size-hero` | `26px` / 800 | | pace title; `28px` for screen titles; `56px` for timer digits |
| `--font-size-tile` | `22px` / 800 | | tile names |
| `--font-size-body` | `15–16px` | | body, list rows |
| `--font-size-small` | `13px` | | labels, captions |
| `--space-page` | `20px` | | horizontal page padding |
| `--space-stack` | `14px` | | gap between home blocks |
| `--radius-card` | `18–22px` | | cards, tiles, pace card |
| `--radius-pill` | `32px` | | Done button, chips |
| `--target-min` | `44px` | | minimum touch target; primary actions 60–64px tall |

Light/dark: both, following the system setting. Fonts: Manrope, bundled so the app works offline.

## Screens

### Setup (first run)
- **Purpose / stories:** create categories, then plan this week · PRD story 1
- **Prototype:** not drawn. It reuses the Categories card and the Plan screen with a step header "1 of 2 · Create your categories" / "2 of 2 · Plan this week" and a primary "Next" / "Plan N slots" button.
- **Layout:** step header → category cards (as Categories) → "+ New category" → primary button pinned at the bottom. No tab bar during setup.
- **States:**

  | State | What the user sees | Screenshots |
  |---|---|---|
  | empty | Title, a short hint "Add 1–6 areas you want to spend time on", "+ New category", "Next" disabled | none (per PRD) |
  | populated | Category cards, "Next" enabled | like [Categories](design/screens/categories-mobile.png) |

- **Interactions:** "+ New category" → inline name field + colour picker (6 swatches, used ones disabled) → card appears. "Next" → Plan step. "Plan N slots" → home.
- **Accessibility:** colour swatches are radio buttons with colour names as labels.

### Week (home)
- **Purpose / stories:** see pace and progress, start a slot with one tap · PRD stories 3, 4, 5, 6
- **Prototype:** `docs/design/source/Mix.dc.html` (screen `home`)
- **Layout:** header (week label · "Plan next week" pill on Sundays) → pace card → Mo–Su strip (7 cells; past days white, today navy, future dashed; a dot per done slot in the category colour) → "What now?" + full-width tiles (name, "n left", items joined by " · ") + caption "Tap to start · 60 min (adjust while running)" → "Done" chips. Desktop: same column, max width ~480px, centred.
- **States:**

  | State | What the user sees | Screenshots |
  |---|---|---|
  | populated | Pace "3 slots left, 4 days to go", strip, 3 tiles, Done chips | [mobile](design/screens/week-mobile.png) |
  | running | The tiles are replaced by a "<Category> running · mm:ss" bar in the category colour | [mobile](design/screens/week-running-mobile.png) |
  | one left | The heading reads "Only one left. No decision needed." with a single tile | none (prototype only) |
  | week complete | The pace card says "Every slot done", plus a card "Week complete." with "Add bonus slot" | none (prototype only) |
  | no plan | The pace card is replaced by "No plan for this week" + primary "Plan this week" | none (per PRD) |

- **Interactions:** tap tile → slot starts, Timer opens. Tap running bar → Timer. "Plan next week" → Plan for next week. "Add bonus slot" → category picker (list of all categories) → tile reappears.
- **Accessibility:** tiles are buttons named "<Category>, n left, start slot". Strip cells have labels such as "Wednesday, 1 slot done". Colour is never the only cue, because tiles and chips carry names.

### Timer
- **Purpose / stories:** run a slot, adjust it, finish or give it back · PRD story 5
- **Prototype:** `Mix.dc.html` (screen `run`)
- **Layout:** "← Week" + category name in its colour → ring (260px, 14px stroke, category colour on the line-colour track) with mm:ss (56px) and "left" → −15 · "60 min slot" · +15 → item chips → "Done" (64px pill, ink) → "Cancel · give slot back" (text button).
- **States:**

  | State | What the user sees | Screenshots |
  |---|---|---|
  | running | Countdown, ring shrinking | [mobile](design/screens/timer-mobile.png) |
  | overtime | "+mm:ss", "Time's up · tap Done", ring empty | none (prototype: "demo: +15 min") |

- **Interactions:** ±15 changes the length (15–240). Done → home with an updated count, dot and pace. Cancel → home, nothing counted. Vibrate + sound once at 0 while the app is open. The "demo: +15 min" button is prototype-only.
- **Accessibility:** the timer updates are not announced every second (an `aria-live` region announces only "Time's up"). ±15 have labels "15 minutes less/more".

### Plan
- **Purpose / stories:** set slots per category for a week · PRD stories 1, 3, 6
- **Prototype:** `Mix.dc.html` (screen `plan`)
- **Layout:** "← Back" → week label → "Plan your week" → "Last week" recap card → "Same as last week" (outlined) → card with one row per category (dot, name, −, count, +) → hint "Max 3 per category · editable until your first slot starts" → primary "Plan N slots".
- **States:**

  | State | What the user sees | Screenshots |
  |---|---|---|
  | editable | As described | [mobile](design/screens/plan-mobile.png) |
  | no previous week | No recap card, no "Same as last week" | none (per PRD) |
  | locked | Steppers disabled, primary replaced by "Locked for this week" | none (per PRD) |

- **Interactions:** −/+ clamp at 0 and the max. "Same as last week" resets the steppers. Save → home.
- **Accessibility:** steppers labelled "One slot less/more for <Category>", with the count announced.

### Categories
- **Purpose / stories:** manage categories and items · PRD story 2
- **Prototype:** `Mix.dc.html` (screen `cats`)
- **Layout:** title → one card per category (dot, name, "n/5", item rows with ×, "Add item…" field + "Add") → "+ New category".
- **States:**

  | State | What the user sees | Screenshots |
  |---|---|---|
  | populated | 3 categories | [mobile](design/screens/categories-mobile.png) |
  | full | "Add item" hidden at 5/5; "+ New category" disabled at 6 | none (per PRD) |
  | delete refused | Message "Has open slots this week — delete after this week" | none (per PRD) |

- **Interactions:** tap name → rename inline. × removes an item. Delete via the category's menu → confirm dialog.
- **Accessibility:** "Remove item <name>" labels; the input has a visually hidden label "New item for <Category>".

### Settings
- **Purpose / stories:** defaults and backup · PRD story 7 (and the storage status from ticket #14)
- **Prototype:** `Mix.dc.html` (screen `settings`)
- **Layout:** title → list card (default slot length, max slots per category, week starts Monday, theme: System) → "Backup" card with the hint and Export / Import buttons.
- **States:**

  | State | What the user sees | Screenshots |
  |---|---|---|
  | populated | As described | [mobile](design/screens/settings-mobile.png) |
  | import error | An inline error under Backup naming the problem; data unchanged | none (per PRD) |

- **Interactions:** length and max open steppers (15-min steps, 1–5). Import → confirm "Replaces all current data" → file picker.

## Navigation
Bottom tab bar (text labels, active tab bold ink): **Week** (home, Timer, Plan) · **Categories** · **Settings**. Timer and Plan
are pushed screens with a "← Week" / "← Back" text button. The Setup flow has no tab bar. No deep links; reopening
the app with a running slot shows home with the running bar.

## Story coverage

| PRD story | Screens |
|---|---|
| 1 First run | Setup, Plan |
| 2 Categories and items | Categories |
| 3 Plan a week | Plan, Week (no plan, Sunday) |
| 4 Week at a glance | Week |
| 5 Do a slot | Week, Timer |
| 6 Bonus slots | Week (week complete) |
| 7 Settings and backup | Settings |

## Design decisions & PRD changes
- One tap starts a slot. The length is adjusted on the Timer, not before, so the tile tap costs nothing extra; a mis-tap is undone by Cancel.
- Category colours were darkened for AA contrast with white text (blue `#2F66D0`, green `#237A4B`, amber `#8F5E0F`).
- No PRD changes came out of the design.
