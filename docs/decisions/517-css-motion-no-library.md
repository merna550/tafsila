# ADR-517 · 2026-12-27 · CSS motion for overlays, no motion library

**Context:** The "Style and motion system" board asks for calm enter/exit motion on Dialog, Sheet, Toast, Select and Tooltip, all of it off with reduced motion.

**Decision:**

- Plain CSS: keyframes and `@utility animate-*` in `packages/ui/src/tokens.css`, applied with Radix `data-[state=open|closed]` variants. Radix Presence keeps a closing node mounted until its animation ends, so exit needs no script.
- Only `opacity` and `transform` are animated; durations come from `--duration-fast/base/slow` (120/200/320 ms) and the one curve `--ease-standard`, changed to `cubic-bezier(.2,.8,.2,1)` (it was used nowhere else).
- Sheets slide along `--dir-sign` (`1`, `-1` under `[dir="rtl"]`) so start and end mirror.
- One global `prefers-reduced-motion: reduce` block removes every animation and transition; Radix then unmounts at once.

**Reason:** no bundle weight, no second source of truth for durations. The count-up (#521) is the only item that needs a few lines of JS.

**Alternatives:** framer-motion (extra dependency and handbook card, duplicate timing values).
