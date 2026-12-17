# Design system

The visual source of truth is `docs/reference/prototype.html`. When in doubt, open it in a browser and compare.

## Principles

- Clean, product-like UI; gamification is visible but mature (students 18–25).
- No gradients, no glow, no emoji icons. Icons are inline SVG paths (copied from the prototype).
- Flat surfaces with 1.5 px borders, generous radii, a soft dotted board behind the stage.
- All UI copy in Romanian with correct diacritics (ă â î ș ț — comma-below, not cedilla).

## Typography

| Use                             | Font                                   | Weight                                  |
| ------------------------------- | -------------------------------------- | --------------------------------------- |
| UI text                         | Nunito (variable, self-hosted)         | 600 body, 700 buttons, 800–900 headings |
| Code, node values, pointer tags | JetBrains Mono (variable, self-hosted) | 400–700                                 |

Body is `600 16px/1.55`. Headings use weight 900 and `letter-spacing: -0.015em`.

## Tokens (`web/src/styles/tokens.css`)

- Surfaces: `--bg`, `--panel`, `--ink`, `--mute`, `--line`, `--dot`.
- Semantic pairs (foreground / tinted background): `--cy/--cyb` (accent, current step), `--ok/--okb`, `--bad/--badb`, `--warn/--warnb`. `--sun` is the star/XP yellow.
- Pointer colours `--p0`…`--p6`: `p0` is always `head`; other pointer variables get `p1`…`p5` in declaration order (cycling); `p6` is the fallback grey. The editor uses brighter dark-only variants `--ev0`…`--ev5`.
- Editor tokens `--ed-*`: the editor is always dark regardless of theme.
- Radii `--r-xs` (5) … `--r-xl` (20), `--r-pill`. Cards use 20, buttons 12, chips 9.
- Spacing scale `--s-1`…`--s-6` (4 px steps); page gutter `--gutter`, page max width 1500 px.
- `--target: 44px` minimum interactive size.

Accessibility: a few light-mode values were darkened vs. the prototype to reach WCAG AA (ADR-013); keep any new text colour ≥ 4.5:1 (axe in `web/e2e/a11y.spec.ts` will fail otherwise).

Themes: `light-dark()` everywhere; `<html data-theme="light|dark">` forces a scheme. With no stored choice the system setting wins.

## Components (prototype class → React component)

| Prototype                          | Component                                     | Notes                                                           |
| ---------------------------------- | --------------------------------------------- | --------------------------------------------------------------- |
| `.top`, `#path`, `.hud`, `.thm`    | `TopBar`, `LevelPath`, `Hud`, `ThemeToggle`   | labels under path pips hidden ≤ 1500 px                         |
| `.task`, `#scop`, `.mas`, `#hints` | `TaskCard`, `GoalStrip`, `Mascot`, `HintList` | warm task background                                            |
| `.ed`                              | `CodeEditor` (CodeMirror 6)                   | always dark, struct line above code, status strip, run controls |
| `.stg`, `.board`, `#stage`         | `StagePanel` + visualizer                     | sticky on ≥ 1081 px                                             |
| `.exp`                             | `ExpectedStrip`                               | dashed pill row, green/red after evaluation                     |
| `#trk`, `.tlm`, `.pl2`             | `Timeline`                                    | one segment per step                                            |
| `.cap`, `#vars`                    | `Explanation`, `VarChips`                     | `aria-live`                                                     |
| `.res`                             | `ResultCard`                                  | stars + XP or reasons                                           |
| `#map`                             | `/map` page                                   | modules, levels, stars                                          |
| `.teach`                           | `TeacherBand`                                 | dark band at the bottom of the level page                       |

## Stage visual rules

- Node: 96×48 card, rounded 12, value part left, `next` slot right (dot = pointer, slash = NULL, red `?` = garbage).
- Main row y=225, top row y=95, first x=80, step 150. List end is a "NULL" pill.
- Arrows: straight on the same row, cubic curve between rows, arc under the row for backward links, self-loop above for a 1-node cycle.
- Pointer tags: rounded rect with a notch pointing down, stacked 31 px apart, coloured `--pN`.
- Error: arrows/nodes red; segfault shows a red tag + dashed red "NULL" box after the last node.
- Finale: dashed ghost outlines of the expected list rise from below and overlap; ok → green, wrong → red + shake + "trebuia X", extra → "în plus", unreachable → "memory leak" (dashed red).

## Mascot

Programmer rabbit (dark hoodie with `{ }`, headphones, glasses). Files in `web/public/mascot/` (extracted by `scripts/extract-mascot.mjs`):
`idle` (default), `laptop` (running), `ok` (success, hops), `bad` (failure, shakes), `hint` (hint given, hops), `point` (demo / solution), `icon` (logo, 96×96).
Messages live in `web/src/mascot/messages.ts`; tone is dry and encouraging, never childish.

## Motion

- Stage tweens: ease-in-out quad, 560 ms / speed per step; finale 850 ms rise + 650 ms shake.
- Bubble "pop" 350 ms, mascot hop/shake 450–500 ms, confetti 1.9 s.
- `prefers-reduced-motion: reduce` disables all CSS animation and stage tweens (instant jumps) and confetti.
