# ADR-520 · 2026-12-27 · Press, hover lift and sliding indicator are CSS utilities

**Context:** The soft-surfaces board asks for press feedback, a 3px card lift and a sliding indicator under tabs. Tailwind lint forbids arbitrary values such as `active:scale-[.97]`.

**Decision:**

- `press` and `lift` are `@utility` rules in `tokens.css` built from the duration and easing tokens; they animate only `scale`, `translate`, `box-shadow` and colours. Lift runs only under `(hover: hover)` and `prefers-reduced-motion: no-preference`, so touch devices never stick on hover.
- `PRESS_CLASSES` and `LIFT_CLASSES` in `styles.ts` name them for the UI package.
- One hook, `useSlidingIndicator`, measures the active item for `Tabs` and `SegmentedControl`; the indicator moves with `transform` only and is placed with `inset-inline-start`, so RTL is correct.
- No motion library (ADR-517).

**Reason:** one recipe for every surface, no arbitrary values, nothing that causes layout shift.

**Alternatives:** Radix has no indicator; a motion library was rejected in ADR-517.
