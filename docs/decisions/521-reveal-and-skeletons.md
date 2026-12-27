# ADR-521 · 2026-12-27 · Entrance, count-up and matching skeletons without a library

**Context:** The "Style and motion system" board asks for a page entrance, staggered lists, counted numbers, growing stage bars and skeletons that look like the screen they stand in for.

**Decision:**

- CSS keyframes `rise`, `grow`, `shimmer` and utilities `animate-rise`, `animate-grow`, `origin-start`, `skeleton-shimmer` in `tokens.css`, built from `--duration-slow` and `--ease-standard`; the global reduced-motion block turns them off.
- One `Reveal` wrapper (stagger by a `--reveal-delay` custom property, 60 ms steps, capped at index 8) and one `useCountUp` hook (`requestAnimationFrame`, 600 ms, ease-out cubic, final value at once under reduced motion or on the server render).
- `Skeleton` gains `cards`, `board`, `profile`; `DataState` gets a `skeleton` prop with `table` as default, so no other screen changes.
- The shimmer animates `background-position` (paint only): the one exception to "opacity and transform only", named in `motion.test.ts`.

**Reason:** no dependency, one source of timing, the value a screen reader or test reads never changes.

**Alternatives:** a motion library (extra weight and a second timing source); opacity-only pulse (the board shows a shimmer).
