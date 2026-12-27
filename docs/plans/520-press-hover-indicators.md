## Plan (#520): press, hover lift, sidebar and sliding indicator

**Order:** build after #515 (shadow-card-hover token, `Card interactive`, `active:scale` on Button already planned there), #516 (`Chip` and `Button` variants) and #517 (ease token `cubic-bezier(.2,.8,.2,1)`, `ease-standard` utility, global reduced-motion block). Independent of #519 and #521. If #515 already landed the Button press and `Card interactive` lift, this plan only verifies and tests them (no second copy).

### Approach

CSS only (Tailwind classes plus tokens, no motion library, as in the #517 decision). Only `opacity` and `transform` animate, plus `box-shadow` and `background-color` colour changes already allowed by the board (`transition-[...]` limited to those). Targets from the board (Style section 2, HomeSoft): press `active:scale-[.97]`; hover lift `-translate-y-[3px]` with the deeper shadow on cards, `-translate-y-px` on primary Button; row hover tint; sliding indicator under tabs.
Shared recipe: one exported constant `LIFT_CLASSES` and `PRESS_CLASSES` in `packages/ui/src/styles.ts` so Button, Card, OptionCard and the web cards use the same string. No arbitrary values (lint): add tokens `--lift-y` is not needed, use `hover:-translate-y-0.5` (2px) vs board 3px: decision: add `translate-y` step via `@utility lift-card { --tw-translate-y: -3px }` in `tokens.css` (token-generated section is not touched; `tokens.css` utilities block, where `duration-*` already live).

### Reuse

- `Button` (`packages/ui/src/button.tsx`): press and hover already planned in #515/#516; extended, not copied.
- `Card interactive` prop (from #515): reused for order cards and start cards by passing `interactive`; no new card.
- `optionCardClass` (`packages/ui/src/option-card.tsx`): gets `PRESS_CLASSES` and `LIFT_CLASSES`.
- `Tabs` (`packages/ui/src/tabs.tsx`) and `SegmentedControl` (`segmented-control.tsx`): extended with the indicator; no new component. A shared hook is created because both need the same measuring: **create** `packages/ui/src/use-sliding-indicator.ts`. Checked `packages/ui/src` and `apps/web/src/shared/hooks`: no hook measures an active child (hooks there are query/form hooks). Not Radix: Radix Tabs exposes no indicator.
- `StatTile` is not changed here (count-up is #521). `Chip` gets press via `PRESS_CLASSES` only.
- Workshop sidebar: `WorkshopShell.tsx` nav links (class string at about line 62) use a shared `NAV_ITEM_CLASSES` in the same file; no new component.

### Files

Create: `packages/ui/src/use-sliding-indicator.ts`, `use-sliding-indicator.test.tsx`, `packages/ui/src/motion-interactions.test.tsx`, `packages/ui/e2e/interactions.spec.ts`, `docs/decisions/520-interaction-motion.md`, `docs/test-cases/ui/520-interaction-motion.md`.
Change:

- `packages/ui/src/styles.ts` (`PRESS_CLASSES`: `active:scale-[.97] motion-reduce:active:transform-none transition-[transform,box-shadow,background-color] duration-fast ease-standard`; `LIFT_CLASSES`: hover translate and `hover:shadow-card-hover`, `motion-reduce:hover:transform-none`; arbitrary `[.97]` is a lint violation, so `tokens.css` gets `@utility press` and `@utility lift` instead and the constants are just `"press"` / `"lift"` class names. Build uses the utilities, not bracket values).
- `packages/ui/src/tokens.css` (`@utility press`, `@utility lift`, `@utility lift-sm` for the 1px Button lift; each uses `var(--duration-*)` and `var(--ease-standard)`).
- `button.tsx` (add `press`, `lift-sm` to primary only; disabled has neither), `card.tsx` (`interactive` uses `lift`), `option-card.tsx` (`optionCardClass`), `chip.tsx` (press), `tabs.tsx` and `segmented-control.tsx` (indicator span, `aria-hidden`, positioned with `inset-inline-start` and width from the hook, moved with `transform: translateX()`; logical so RTL works; first paint without transition so it does not fly in), `icon-button.tsx` (inherits Button).
- `apps/web/src/features/orders/components/OrderCard.tsx` (`interactive`), `design-picker/components/StartCards.tsx` (`interactive`), `workshop-shell/WorkshopShell.tsx` (nav item: `transition-colors duration-fast`, hover `bg-background/10`, active item `bg-background/15`; press on the item), option cards in `design-picker/components/FieldChoice.tsx` and `upload-design/components/CategoryChoiceGroup.tsx` only if they do not go through `OptionCard` (grep first).
- Existing tests that assert class strings: `button.test.tsx`, `option-card.test.tsx`, `form-controls.test.tsx`.
- `docs/frontend/design-system.md` (Motion: press, lift, sliding indicator), SRS NFR UI polish line.

### Data / API

None.

### Tests

- Unit (ui): primary Button has `press` and `lift-sm`; disabled Button has neither; `Card interactive` has `lift`, plain Card does not; `OptionCard` has both; `useSlidingIndicator` returns offset and width of the active item from a mocked `getBoundingClientRect`, updates on value change and on `ResizeObserver` callback, returns zero before layout; Tabs renders one indicator, `aria-hidden`; changing `value` moves it; SegmentedControl same; RTL case (`dir="rtl"`) uses the inline-start offset.
- Token guard: extend the #517 `motion.test.ts` so `press`, `lift`, `lift-sm` only reference `var(--duration-*)`, `var(--ease-standard)` and only `transform`/`box-shadow`/`background-color` properties (no `width`, `height`, `top`, `margin`).
- e2e (Playwright on stories, `emulateMedia`): hover on interactive Card moves it up 3px (compare bounding box before and after the transition); press (`mouse.down`) scales Button; Tabs indicator box matches the selected tab after click and after ArrowLeft; with `reducedMotion: "reduce"` hover and press change nothing and indicator jumps (no transition: computed `transition-duration` is `0s`). Web e2e: sidebar item hover colour changes, active item marked `aria-current`.
- Layout shift: at 390px width on `/orders` and `/home`, `document.documentElement.scrollWidth <= innerWidth` while hovering a card (lift must not create scroll); CLS measured through `PerformanceObserver` is 0 for press and hover.
- Visual: story snapshots unchanged except Tabs and SegmentedControl (indicator) renewed through the Docker procedure; hover states are not snapshotted.
- Manual: TC-UI-520-01 press on buttons, chips, option cards, -02 hover lift on order, start and option cards (desktop), -03 sidebar hover/active, -04 tabs indicator slides in Arabic and English, -05 OS "reduce motion" on: nothing moves, -06 phone width: no scroll or jump.

### Risks

- Lift on a card clipped by `overflow-hidden` parents (board columns): check `OrdersBoard` column wrappers; add padding inside the wrapper rather than removing overflow.
- Touch devices stick on hover: wrap lift in `@media (hover: hover)` via `@custom-variant` in the utility.
- Indicator wrong before fonts load: hook re-measures on `ResizeObserver` and `document.fonts.ready`.
- Double work with #515: first step of the build is to read `button.tsx`/`card.tsx` after #515 and only add what is missing.

### Size / labels

Stays **size:M**, plan:sonnet / build:sonnet. `node scripts/needs-interactive.mjs` on the files: `no`. No `needs:decision`. Status label left for Merna.

## Deviations

- `button.tsx` is not touched (#516 owns it in parallel; it already has `active:scale-95` from #515): the Button press and the 1px primary lift move to a follow-up once #516 merges.
- `chip.tsx` does not exist yet (comes with #516): its press is left to that issue.
- `Card interactive` already lifted (2px) from #515; it now uses the shared `lift` utility (3px).
- Press and lift are `@utility` rules, so `PRESS_CLASSES`/`LIFT_CLASSES` are plain class names.
- Hook unit tests cover the pure `measureIndicator`/`indicatorStyle` and SSR markup (no DOM test environment in `packages/ui`); moving on change, RTL and reduced motion are in the Playwright spec.
- Visual snapshots of Tabs and SegmentedControl are stale and need regenerating through the workflow (no Docker here).
