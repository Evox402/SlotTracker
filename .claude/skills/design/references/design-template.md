# DESIGN: <Project name>

> The agreed UI and the contract that evidence and review are checked against. Features update it via `/design #N`.

## Direction
<2–3 sentences: the look and feel and why it fits the users. Rejected directions, one line each with why.>

## Source & viewports
- **Design source:** `docs/design/source/` (<claude.ai Design canvas files | self-contained HTML>)
- **Live design:** <canvas or artifact link> — open it with the `artifact-emulator` skill to click through
  a flow, if this session has it. The screenshots below are the reference either way.
- **Viewports:** <mobile 390×844 | mobile 390×844 + desktop 1280×800 | desktop 1280×800>. Screenshots,
  e2e tests, evidence and review use exactly these.

## Tokens
Exact values from the source. The first ticket ports these into the app theme under these names.

| Token | Value (light) | Value (dark) | Used for |
|---|---|---|---|
| `--color-bg` | `#…` | `#…` | page background |
| `--color-primary` | `#…` | `#…` | main action |
| `--font-size-body` | `16px` | | … |
| `--space-2` | `8px` | | … |
| `--radius` | `…` | | … |

Fonts: <system stack or bundled font>. Drop the dark column if there's no dark mode.

## Screens

### <Screen name>
- **Purpose / stories:** <what the user does here> · PRD stories <1, 3>
- **Source:** `docs/design/source/<file>`
- **Layout:** <regions top to bottom; what changes between viewports, if there are several>
- **States:**

  | State | What the user sees | Screenshot |
  |---|---|---|
  | populated | … | [mobile](design/screens/<screen>-mobile.png) |
  | empty | … | [mobile](design/screens/<screen>-empty-mobile.png) |
  | error | … | … |

- **Interactions:** <tap X → Y; swipe; dialogs; animations (duration, what moves); keyboard>
- **Accessibility:** <focus order, labels, touch targets ≥44px, contrast notes>

<repeat per screen>

## Navigation
<How the user moves between screens (Mermaid or a short list). Back behaviour, deep links.>

## Story coverage

| PRD story | Screens |
|---|---|
| 1 | <screen>, <screen> |

## Design decisions & PRD changes
<Choices made during refinement with a one-line reason; PRD changes the user confirmed.>
