# DESIGN: <Project name>

> The agreed UI. The prototype in `docs/design/prototype/` is the visual reference; this file is the
> contract the validator checks screenshots against. Features update it via `/design #N`.

## Direction
<2–3 sentences: the look and feel and why it fits the users. Rejected directions, one line each with why.>

## Tokens
Same names and values as the prototype's `:root` block. Ticket #1 ports these into the app theme.

| Token | Value | Used for |
|---|---|---|
| `--color-bg` | `#…` | page background |
| `--color-primary` | `#…` | main action |
| `--font-size-body` | `16px` | … |
| `--space-2` | `8px` | … |
| `--radius` | `…` | … |

Light/dark: <both / light only / …>. Fonts: <system stack or bundled font>.

## Screens

### <Screen name>
- **Purpose / stories:** <what the user does here> · PRD stories <1, 3>
- **Prototype:** `docs/design/prototype/<file>.html`
- **Layout:** <regions top to bottom; what changes between mobile and desktop>
- **States:**

  | State | What the user sees | Screenshots |
  |---|---|---|
  | populated | … | [mobile](design/screens/<screen>-mobile.png) · [desktop](design/screens/<screen>-desktop.png) |
  | empty | … | … |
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
