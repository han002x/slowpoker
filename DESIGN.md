# DESIGN.md — Slowpoker UI & Table Design System

The design specification for **Slowpoker** — an invite-only, no-limit Texas Hold’em web app for 2–9 players built around tactile table clarity, dual dark themes, and responsive viewport-first play.

---

## 1. Design Principles

1. **Table Clarity & Speed Over Noise:** Chrome stays quiet so the felt, community cards, stacks, pot, blinds, and acting seat read at a glance. Rely on solid panels (`--panel`) separated by crisp `1px` borders (`--border`) for app chrome; reserve sculpted depth, lighting sweeps, and drop shadows for physical table objects (felt, rail, playing cards, chips, dealer puck) and floating dialogs.
2. **Viewport-Fit Desktop & Thumb-First Mobile:** Fit the Lobby, Room, Profile, and Leaderboard into a single `100dvh` desktop viewport (`>= 861px` wide and `>= 600px` tall) with bounded internal scroll regions (`Action history`, `My tables`, standings tables). On compact viewports, collapse chrome automatically during active play and anchor thumb-reachable turn controls (`44px–48px` targets) plus a bottom-sheet raise drawer.
3. **Tactile Poker Craft & Immediate Feedback:** Playing cards, clay chip stacks, blind tokens, dealer pucks, and raise controls carry physical card-room affordances without clutter. Routine UI states respond in `100ms–160ms`; dramatic moments (card deals, pot bumps, radial turn clocks, and the Dealer’s Squeeze all-in run-out) follow synchronized timelines paired with optional procedural Web Audio.
4. **Scannable Seat & Game-State Parity:** Every player and turn state — you vs. opponents, acting seat, folded, all-in, showdown winner, live online presence, paused idle clock, and automatic timeout — has an unambiguous visual signature that stays readable from heads-up (2 seats) through full-ring (9 seats).
5. **Dual-Theme Native (Token-Driven):** All surfaces, borders, text, radii, display typography, felt/rail materials, and the SVG brand mark flow through CSS custom properties in `src/client/themes.css`. Components switch cleanly between **Clubhouse** (default) and **After Hours** without hardcoded theme colors.

---

## 2. Visual Style & Aesthetic Direction

* **Lounge Craft Meets Broadcast Precision:** Two dark themes let players choose their mood while keeping identical information architecture:
  * **Clubhouse (Default):** Warm card-room atmosphere — deep forest canvas, brass accents, `Fraunces` editorial serif headings, double-lined rim trim, felt weave texture, and stitched rail detail.
  * **After Hours:** Sharp late-night broadcast atmosphere — midnight navy canvas, luminous cyan accents, `Manrope` display headings, hairline grid backdrop, glowing table rim, and monospace HUD metadata.
* **Dark-First, Low-Glare Neutrals:** Both themes run under `color-scheme: dark` so warm ivory playing cards (`#fcfaf2`–`#e6dec7`), denominated clay chips, and active-turn signals pop effortlessly over long sessions.
* **Selective Accent Restraint:** Reserve `--accent` (`#f1c872` brass / `#62e4ff` cyan) for primary CTAs, active-turn indicators, raise amounts, current street pips, viewer standings highlights, and action-history outcomes. Reserve `--gold` (`#ffda94`) for showdown/winner auras and paused idle-mode clocks.
* **Editorial-Meets-Tabular Typography:** Pair `Fraunces` (Clubhouse display) or `Manrope` (UI sans & After Hours display) with `Georgia, serif` for card pips/watermarks and `ui-monospace, monospace` for room codes, player IDs, and After Hours HUD readouts. Enforce `tabular-nums` on every chip count, clock, equity readout, and leaderboard column.

---

## 3. Themes & Semantic Color System

Themes are selected via `data-theme` on `<html>`, persisted per browser under `localStorage["slowpoker.theme"]` (synced across tabs via `storage` events, degrading safely to `clubhouse` if storage is blocked), and mirrored to `<meta name="theme-color">` and the favicon fragment (`/spade.svg#<theme>`).

### 3.1 Clubhouse Theme (Default — Forest Green & Brass)

```css
:root, [data-theme="clubhouse"] {
  /* Surfaces & Borders */
  --bg: #0b1c19;                 /* Application canvas, recessed wells, seat pods */
  --panel: #142d27;              /* Cards, sidebar panels, controls console, dialogs */
  --selected: #25473b;           /* Active nav pills, viewer seat, selected rows, hover base */
  --border: #36564c;             /* Default 1px panel, table, and divider borders */

  /* Text */
  --ink: #fcf5e3;                /* Primary warm ivory text */
  --muted: #b2c8be;              /* Secondary labels, descriptions, metadata */

  /* Accents & Feedback */
  --accent: #f1c872;             /* Primary CTA, active turn, raise amount, focus ring */
  --on-accent: #241d0e;          /* High-contrast ink on --accent fills */
  --positive: #91e6ba;           /* Chip payouts, positive net chips, tournament/idle tags, ahead equity */

  /* Table Materials */
  --felt: #146348;               /* Woven emerald poker felt */
  --rail: #634938;               /* Leather-brown padded table rail & card backs */
  --rim: #d5b173;                /* Brass inner/outer table rim & hero double frame */

  /* Theme Typography, Radii & Brand Mark */
  --display: Fraunces, Georgia, serif;
  --heading-weight: 560;
  --radius: 16px;
  --control-radius: 9px;
  --spade: url("/spade.svg");
}
```

### 3.2 After Hours Theme (Midnight Blue & Cyan)

```css
[data-theme="after-hours"] {
  /* Surfaces & Borders */
  --bg: #080f1d;                 /* Deep midnight application canvas */
  --panel: #101f35;              /* Panels, cards, controls console, dialogs */
  --selected: #17374e;           /* Active nav pills, viewer seat, viewer standings row */
  --border: #304966;             /* Crisp slate-blue 1px borders */

  /* Text */
  --ink: #f1f8ff;                /* Crisp cool-white primary ink */
  --muted: #b1c6dc;              /* Secondary labels and metadata */

  /* Accents & Feedback */
  --accent: #62e4ff;             /* Electric cyan CTA, active turn, glowing rail accents */
  --on-accent: #071d2a;          /* High-contrast dark ink on --accent fills */
  --positive: #79edbe;           /* Payouts, positive ratings/chips, ahead equity */

  /* Table Materials */
  --felt: #173e66;               /* Deep broadcast-navy felt (gradient to #112947) */
  --rail: #0c223b;               /* Midnight table rail & card backs */
  --rim: #4a9bbc;                /* Cyan-steel luminous rim */

  /* Theme Typography, Radii & Brand Mark */
  --display: Manrope, system-ui, sans-serif;
  --heading-weight: 800;
  --radius: 10px;
  --control-radius: 6px;
  --spade: url("/spade.svg#after-hours");
}
```

### 3.3 Derived Tokens & Global Constants

```css
:root {
  color-scheme: dark;
  --gold: #ffda94;               /* Showdown border aura, winner glow, paused clock, compact street bets */
  --page: 1140px;                /* Max page container width */
}

:root, .theme-option {
  --outline: color-mix(in srgb, var(--border), var(--muted) 36%);
  --hover: color-mix(in srgb, var(--selected), var(--ink) 10%);
  --accent-soft: color-mix(in srgb, var(--accent) 22%, transparent);
}
```

### 3.4 Semantic Game, Presence & Feedback Tokens

| State / Role | Color Value | Usage |
| :--- | :--- | :--- |
| **Live / Online** | `#bde993` (live dot) / `#aee58a` (avatar dot) | Active room connection indicator, online player badge |
| **Connecting / Reconnecting** | `#ffd181` | Degraded polling state dot |
| **Your Turn / Raise / Active Street** | `var(--accent)` | Active seat ring & border, primary CTA, raise readout, lit street pips |
| **Positive / Payout / Ahead Equity** | `var(--positive)` | `+chips` awards, net-positive standings, tournament/idle metadata, leading all-in equity |
| **Showdown / Winner / Paused Clock** | `var(--gold)` (`#ffda94`) | Showdown stage/console borders, winner seat aura, idle-mode paused timer |
| **All-In / Winner Callout** | `#f6da93 → #dfb45b` / `#ffe7a8 → #e6be64` | High-contrast metallic gold seat callout pills (`#241908` / `#1e1606` ink) |
| **Clock Warning (`<= 15s`)** | `#ffd98e` / `#6b5830` border (`#d89e43 → #ffd584` bar) | Decision countdown approaching expiry |
| **Clock Urgent (`<= 8s` / `<= 10s` ring)** | `#ffb3a7` / `#ff9b8a` on `#281918` (`#7c423b` border) | Pulsing countdown pill and urgent radial seat timer |
| **Error / Danger / Behind Equity** | `#ffaeaa` (text/equity), `#ffb9b3` on `#492d29` (danger hover) | Validation/API errors, Fold button hover, trailing all-in equity |
| **Folded Seat** | `#c2b2b0` on `#2b2121` (`#543c3b` border), `opacity: 0.58` | Dimmed, desaturated folded seats (`saturate(0.65)`) |
| **Blind Tokens** | SB `#dce9ff` on `#35506b → #23374b`; BB `#ffe8b6` on `#685027 → #483719` | Seat-attached Small Blind and Big Blind chips |
| **Card Face Ink** | `#251d2d` (♠ ♣) / `#ad302b` (♥ ♦) on `#fcfaf2 → #e6dec7` | Crisp playing card legibility across both dark themes |

### 3.5 Player Avatars & Clay Chip Denominations

* **Avatars (`src/shared/schemas.ts`, 6 selectable palettes):** `jade` (`#3f573a → #2d3f29`), `indigo` (`#464a79 → #313457`), `gold` (`#69542d → #4b3b1f`), `rose` (`#6e404c → #4e2c35`), `sky` (`#2c596a → #1e3f4b`), `plum` (`#5d406c → #412c4c`). Initials render in high-contrast pastel tint (`1–2` characters) inside a subtly beveled square (`var(--control-radius)`).
* **Chip Denominations (`src/client/components/chips.tsx`):** `1` slate `#6f8376`, `5` terracotta `#c8765a`, `25` emerald `#77ab59`, `100` charcoal/gold `#303733`, `500` plum/gold `#7a467c`. Each chip renders with a dashed edge ring and dark extruded side lip (`--chip-side`).

---

## 4. Typography

### Font Stack Roles

All primary fonts are self-hosted variable WOFF2 files via `@fontsource-variable/*` with `font-display: swap` and `font-synthesis: none`:

* **UI Sans (Primary):** `Manrope` (`200–800`), fallback `system-ui, sans-serif`. Used for body text, navigation, buttons, forms, card ranks, tables, and After Hours display headings.
* **Editorial Display (Clubhouse):** `Fraunces` (`100–900`, normal + italic), fallback `Georgia, serif`. Used for the brand wordmark, lobby hero, page titles, dialog headings, lobby action titles, and the waiting-table headline. (After Hours overrides `--display` to `Manrope` weight `800` and removes italic emphasis in the hero.)
* **Card & Felt Serif:** `Georgia, serif` for suit pips, card-back medallions, lobby mascot Aces, and the felt center spade watermark.
* **Monospace (Technical & HUD):** `ui-monospace, monospace` for 8-character player IDs, room invite codes, and — in After Hours — eyebrows, hand counters, and turn clocks.

### Type Scale & Hierarchy

| Role | Size | Line Height | Weight | Letter Spacing | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Lobby Hero (H1)** | `clamp(2.9rem, 5.4vw, 4.75rem)` | `0.99` | `var(--heading-weight)` | `-0.059em` | Lobby hero headline (scales with `dvh` on viewport-fit desktop) |
| **Page Title (H1)** | `clamp(2.5rem, 5vw, 4.05rem)` (`clamp(2rem, 5dvh, 3.4rem)` desktop fit) | `1.04` | `var(--heading-weight)` | `-0.052em` | Room name, Profile title, Leaderboard title |
| **Dialog / Action H2** | `1.6rem–1.9rem` | `1.1–1.12` | `var(--heading-weight)` | `-0.045em` | Modal titles, Create/Join/My Tables headings |
| **Section / Console H2** | `1.06rem` | `1.25` | `800` | `-0.022em` | Turn console heading, sidebar panels, Profile cards |
| **Body & Inputs** | `0.85rem–0.93rem` (`1rem` inputs at `<= 530px`) | `1.45` | `400–500` | `0em` | Descriptions, form inputs (16px on mobile avoids iOS auto-zoom) |
| **Compact UI & Nav** | `0.82rem–0.86rem` | `1.25` | `750–800` | `-0.01em` | Buttons, nav links, standings tables, result plaques |
| **Table / Seat / History** | `0.68rem–0.76rem` | `1.2–1.4` | `650–800` | `0em` | Seat names/stacks, stage meta, turn clocks, action history rows |
| **Eyebrow & Micro Pills** | `0.55rem–0.69rem` (uppercase) | `1` | `800–900` | `0.05em–0.15em` | Section eyebrows, seat callouts, `RIVER` broadcast tag, blind tokens |

*Rule:* Apply `font-variant-numeric: tabular-nums;` to all chip stacks, pots, blinds, raise amounts, turn clocks, hand counters, win equities, and leaderboard/session tables. Format chip integers consistently via `Intl.NumberFormat` (`chips.format`).

---

## 5. Layout, Spacing, Breakpoints & Elevation

### Application Shell

* **Container:** Centered `.page` (`width: min(1140px, calc(100% - 64px))`), tightening horizontal page gutters to `16px` (`<= 860px`), `12px` (`<= 530px`), and `8px` (`<= 370px`). Minimum supported viewport width is `320px`.
* **Site Header:** 3-column grid (`1fr auto 1fr`), `clamp(54px, 8dvh, 69px)` desktop height (`59px` mobile), `1px` bottom border (`--border`): Brand mark + wordmark left, `Lobby` & `Leaderboard` center, `ThemePicker` + `Profile` link right.
  * During active play on compact viewports (`<= 860px` wide or `<= 599px` tall), `.site-header` hides (`#root:has(.room-playing) .site-header { display: none }`) so the table gains vertical room; a compact back-to-lobby chevron and `ThemePicker` move inline into `.room-heading`.
* **Site Footer:** Rendered on Lobby, Leaderboard, and Profile; omitted on `/room/:id`.

### Page Archetypes

* **Lobby:** 3-row viewport-fit desktop grid — Hero card (`1.1fr 1fr` copy + fanned mascot Aces), Player ID strip (read-only 8-char ID, Copy, `Save ID`, `Replace ID`), and a 3-column action row (`Create room`, `Join room`, `My tables`) whose order and `.lobby-primary` treatment dynamically promote an incoming `?join=` invite or an active `playing` table.
* **Poker Room:** 2-column grid — `minmax(0, 1fr)` left table column (flex-growing `.poker-stage` + `.controls` console) and `minmax(244px, 284px)` right sidebar (`216px–242px` at `<= 960px`, single-column stack at `<= 860px`). Once a hand is playing, `.room-tabs` switches the sidebar cleanly between `History`, `Players (N)`, and `Invite`.
* **Profile & Leaderboard:** Viewport-fit desktop dashboards with sticky `<thead>` scroll tables. Below `530px`, Profile session rows reflow into 4-column `data-label` cards; below `660px`, Leaderboard collapses intermediate columns and reveals a compact stats subline beneath each player name.

### Responsive & Container-Query Strategy

* **Viewport Breakpoints:**
  * `min-width: 861px` & `min-height: 600px`: `100dvh` viewport-fit desktop layout (with compressed heights at `600px–780px` and `600px–670px`).
  * `max-width: 960px`: narrower sidebar and gentler `20deg` table tilt.
  * `max-width: 860px` or `max-height: 599px`: compact play mode — hides site header, activates bottom-sheet raise drawer, makes active turn controls sticky (`bottom: env(safe-area-inset-bottom)`), and switches sidebar to tabbed view.
  * `max-width: 530px`: phone optimizations — `1rem` inputs, centered single-line card rank+suit during play, hidden seat avatars during play for maximum stack legibility, `16deg` table tilt.
  * `max-width: 410px` / `370px`: progressively hides brand text/street pips/outs suffix to prevent header or board overflow down to `320px`.
* **Table Container Queries (`container: poker-felt / size` on `.felt-area`):**
  * `height < 420px` or `width < 450px`: collapses floating street-bet chip pills into inline gold readouts inside `.seat-copy` and flips dealer/blind tokens inward on right-hand seats.
  * `height < 376px` & `width >= 530px`: shifts hero hole cards to the right of the hero seat badge on short landscape screens.
  * `height < 315px` or `width < 360px`: tightens board gaps, hides pot chip stack, and scales down cards/badges.
  * **9-Player De-Crowding (`data-seats="9"`):** Caps seat badges at `19cqw`, lifts dealer/blind tokens clear of adjacent top-rail cards, drops the `"Guest "` prefix below `480px`, and hides seat avatars below `650px`.

### Radii & Elevation

* **Radii:** Theme-controlled `--radius` (`16px` Clubhouse / `10px` After Hours) for surfaces and modals; `--control-radius` (`9px` / `6px`) for buttons, avatars, and inputs; `22px 22px 0 0` for the mobile raise bottom sheet; `999px` / `50%` for pills, pots, oval table layers, dealer puck, and status dots.
* **Elevation:** Flat `1px solid var(--border)` panels with subtle luminance steps (`--bg` → `--panel` → `--selected`) for chrome. Physical 3D lip shadows (`2px–3px` bottom thickness + ambient drop) apply strictly to cards, chips, dealer puck, blind tokens, and tactile raise buttons. Floating modals sit over `#000b` (`#0007` for the raise sheet) with `box-shadow: 0 16px 65px #0008`.

---

## 6. Core Components & Poker Interaction Patterns

### 6.1 Buttons, Inputs & Dialogs (`src/client/components/ui.tsx`)

* **Buttons (`cva` variants, `min-height: 43px`, `44px–48px` on mobile/turn actions):**
  * `default` (Primary): Solid `--accent` fill with `--on-accent` ink; hover mixes `18%` white.
  * `outline`: `--selected` surface with `--outline` border; hover shifts to `--hover`.
  * `ghost`: Transparent, `--muted` ink; hover fills `--selected` with `--ink`.
  * `danger`: Transparent with `--outline` border (used for **Fold**); hover shifts to `#492d29` fill, `#a36560` border, `#ffb9b3` ink.
  * Disabled buttons retain layout at `opacity: 0.48`.
* **Inputs & Selects:** Recessed `--bg` fill, `1px solid var(--outline)`, `min-height: 43px`, `border-radius: 9px`.
* **Dialogs (Radix UI):** Centered modal (`max-width: 460px` narrow, `680px` at `>= 660px` for room creation's 4-column settings grid; `410px` for Theme Picker) with `Escape`/backdrop close and an accessible `32px` (`44px` mobile) close icon button.

### 6.2 3D Poker Table, Seats & Cards (`Table.tsx`, `cards.tsx`, `chips.tsx`)

* **Stage Header:** Left status pill (`.live-dot` + phase or run-out label), center 5-pip `.street-progress` track (`preflop`, `flop`, `turn`, `river`, `showdown`), right metadata (`SB/BB` blinds pill, `Hand N`, and Web Audio mute toggle).
* **3D Oval Table:** `perspective: 1080px` (`960px` tablet, `780px` phone) framing a tilted `.table-3d` (`rotateX(23deg)` → `20deg` → `16deg`) composed of floor shadow, apron, padded rail (+ dashed stitch in Clubhouse, cyan glow in After Hours), dealer shoe, textured felt with key-triggered street light sweep, and faint spade watermark.
* **Spatial Seat Ring (1–9 Players):** The viewer always anchors at bottom center (`50%, 86%`), rotating other seats clockwise from `ownSeat`. Seats carry depth classes (`far: 0.95`, `mid: 1.0`, `near: 1.02`), directional street-bet pills (`data-bet-dir`), an SVG perimeter countdown ring (`SeatTimerRing`), `DealerPuck` (`D`), `SB`/`BB` `BlindToken`s, and a bottom status pill (`Check`, `Call`, `Raise`, `All in`, `Fold`, `Winner`, or live all-in broadcast equity `XX% · N outs` with animated bottom fill bar).
* **Playing Cards (`5:7` aspect ratio):**
  * Three sizes: `regular` community (`clamp(30px, 4.9vw, 56px)`), `hero` fanned viewer hole cards (`-7deg/+7deg`, lifting `-4px` on hover or your turn), and `small` opponent cards.
  * Ivory gradient front with court frame on `J/Q/K/A`, diagonal sheen glare, and mirrored bottom-right corner (`>= 820px`). On `<= 530px` during active play, cards switch to a high-legibility centered rank+suit face.
  * Showdown winning 5-card combinations elevate (`-4px`) with a `2px` `--accent` ring and glow.
* **Chip Stacks:** `ChipStack` decomposes any chip integer into 1–2 vertical 3D columns (`sm`, `md`, `lg`) capped at 4–5 chips per column so the pot and street bets remain compact and visually proportional.

### 6.3 Turn Controls & Raise Sizing (`Controls.tsx`)

* **Console States:**
  * `controls-active` (Your turn): Highlighted border/gradient (`--accent`), inline stack readout, turn clock, raise module, and `Fold` / `Check or Call X` / `Raise to X` (or `All in`) button bar.
  * `controls-idle` (Waiting): Acting player avatar + 3-dot wave indicator, or idle-mode pause notice (`Play resumes when this player returns to the table.`).
  * `controls-runout` (All-in broadcast): `--accent` border, sparkle emblem, live stage chip, and `aria-live="polite"` street caption.
  * `controls-result` (Showdown / Game complete): `--gold` border with animated `.result-plaque` rows (winner avatar, hand rank, chip stack, `+chips` payout; viewer wins highlight in `--selected` + `--accent`).
* **Raise Sizing:** Desktop shows inline `-`/`+` big-blind step buttons, recessed range slider with `--accent` progress fill, and deduplicated quick presets (`Min`, Pot or `2×`, Midpoint, `All in`). On compact screens, tapping `Raise…` opens a bottom-sheet Radix dialog showing `Add X chips` and `Y left`. Submitting at `bounds.max` emits `{ type: "all_in" }` so history records an all-in accurately.
* **Decision Clocks:** Pair `.turn-clock` (`Xs`) with `.countdown-meter` progress bar (hidden on narrow mobile to save space), transitioning through normal → warn (`<= 15s`) → pulsing urgent (`<= 8s`), or `Paused · Xs left` in idle mode.

### 6.4 Action History, Room Sidebar & Standings (`ActionHistoryPanel.tsx`, `Room.tsx`, `Leaderboards.tsx`)

* **Action History:** Reverse-chronological log grouped under sticky `Hand N` headers. Each row shows `[Player Name / Street]` on the left and `[Action + Amount / Timed out]` on the right (calls/all-ins report chips added; raises report total raised to). Paginates via `Older` / `Newer` / `Latest` without resetting the viewer's scroll position when live actions arrive.
* **Standings:** Pill-segmented `.rank-scope` controls toggle Room vs. All-time and Tournament rating vs. Net chips. The current player’s row receives `.viewer-row` (`--selected` background + `4px` inset `--accent` bar) and a `· You` label. Formula details live in a lightweight help dialog.

### 6.5 Iconography & Brand Mark

* **UI Icons:** `lucide-react` outline icons sized `14px–18px` inline (`13px–16px` mobile; `22px` back chevron and fallback avatar).
* **Brand Mark (`public/spade.svg`):** Custom sleepy-eyed spade mark using an SVG `<mask>` and `#after-hours:target` fill swap (`#f1c872` → `#62e4ff`) so the same vector serves as header logo, waiting-table emblem, theme preview, hero Ace-of-Spades centerpiece, and dynamic browser favicon.

---

## 7. Motion, Audio & Accessibility

### Motion Tokens

* **Micro (`100ms–140ms`):** Tactile step/preset press (`translateY(1.5px–2.5px)`), slider thumb scale, button press (`cubic-bezier(0.22, 1, 0.36, 1)`).
* **Standard (`160ms–280ms`):** Color/border transitions, pot value bump (`scale(1.16) → 1`), chip drop, callout pop, result plaque slide-in, seat active lift.
* **Choreographed (`320ms–1450ms`):** Standard 3D card flip deal (`460ms`, `75ms` stagger), felt light sweep (`850ms`), turn snap (`420ms` with subtle spring `cubic-bezier(0.18, 1.12, 0.32, 1)`), river squeeze cover peel (`1450ms`), river landing shockwave (`650ms`).

### All-In Run-Out Choreography (`src/client/features/poker/useRunout.ts`)

When all remaining contenders are all-in before the river, Slowpoker runs a server-timestamped **Dealer’s Squeeze + Broadcast** sequence (`lock` → `flop` → `turn-hover` → `turn` → `river-ready` → `river-peel` → `river-land` → showdown):

* **Zero-Spoiler Sync:** Step index is derived synchronously from `serverTime - runout.startedAt` so refreshes or rejoins resume mid-sequence without flashing the final result first.
* **Broadcast Cues:** Spotlights, dark vignette (`0.48` → `0.82` on river squeeze), accented rail glow, floating `RIVER` badge, live street-by-street win equities (`computeAllInEquity`) with outs count, and a landing shockwave + glare sweep.
* **Reduced-Motion Bypass:** When `(prefers-reduced-motion: reduce)` matches, `useRunout` resolves immediately to the final revealed board and showdown result.

### Procedural Web Audio (`src/client/lib/sound.ts`)

* Synthesized in-browser via `AudioContext` (zero external audio files), unlocked on first pointer or keyboard gesture.
* Controlled by the table header mute toggle (`slowpoker.sound` in `localStorage`, cross-tab synced).
* Six subtle cues match the run-out timeline: `playAllInLock`, `playCardDeal` (bandpass noise flick), `playTurnSnap`, `playRiverTension` (rising filtered drone + soft heartbeat pulses, cleanly cancelled on unmount/completion), `playRiverReveal`, and `playShowdownWin` (brighter 3-note triad when the viewer wins).

### Accessibility & Resilience

* **Contrast:** Maintain `>= 4.5:1` WCAG AA contrast on all text/background pairings across both Clubhouse and After Hours themes.
* **Keyboard Focus:** Crisp `2px solid var(--accent)` focus rings with `3px` offset (`-2px` inset on scrollable panels/tables) via `:focus-visible`.
* **Touch Targets:** Minimum `44px × 44px` interactive hit area on mobile header controls, theme trigger, dialog close buttons, raise steppers, and turn action buttons.
* **Screen Reader Semantics:**
  * `role="status"` on loading states, copy confirmations, profile saves, paused clocks, and reconnecting banners; `role="alert"` on `ErrorText`.
  * `aria-live="polite"` on run-out status captions, showdown payouts, and mobile raise chip-cost summaries.
  * Explicit `aria-label` on every playing card (`"ace of spades"` / `"Hidden card"`) and win-odds badge; `aria-pressed` on theme options, raise presets, room tabs, and leaderboard toggles; `aria-current="page"` on active nav links.
* **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` disables all keyframe animations, zeros transition durations, disables smooth scrolling, and skips timed run-out delays.
* **Storage Degradation:** Blocking `localStorage` never breaks layout, navigation, theme switching (within the tab), or sound controls.
