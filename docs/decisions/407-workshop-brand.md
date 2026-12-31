# ADR-407 · 2026-12-11 · The indigo brand replaces teal, rolled out in two stages

## Context

The workshop-management canvas (`docs/design/workshop-canvas/`) is drawn in indigo `#4338CA` with Alexandria headings; the shipped app uses teal `#0E6B65` and IBM Plex Sans Arabic. Merna decided on 2026-12-11 that the canvas brand becomes the project's brand, starting with the workshop area, and that the pattern engine must not be affected.

## Decision

1. **Indigo and Alexandria are the project brand.** The workshop canvas hex values are the source (ink `#1C1F33`, indigo `#4338CA`, chalk `#E4572E`, fabric `#F5F3EF`, paper `#FFFFFF`, indigo-soft `#EEF0FF`).
2. **Stage 1 (this issue): a scoped theme.** `docs/design-system/tokens.json` has a `workshop` group; `pnpm tokens` generates `[data-brand="workshop"] { … }` in `packages/ui/src/tokens.css`. Tailwind utilities read CSS variables, so every `packages/ui` component follows the scope with no change. Screens outside it, the engine and every existing snapshot are untouched.
3. **Stage 2 (done in #592, [ADR-592](592-theme-default.md); items 2 and 6 no longer need the scope): make the workshop theme the default** and renew all visual snapshots in one PR, once the workshop screens are done and Merna is happy with them.
4. **Order stage colours and the late-payment colour are semantic and global** (`order-*`, `late-*`), the same in both themes (canvas README: they carry meaning, not identity).
5. **Derived values** (the canvas does not define them): sunken surface `#ECE9E2`, control border `#8A8896` (3:1 on white), accent-soft `#FFEDE6`, primary hover `#312E81`, text on chalk `#12142B`. Chalk coral is a **fill** colour only: it is 3.7:1 on white, so it is never text (tested).
6. **Alexandria is for headings inside the scope.** Self-hosted (ADR-480); the browser fetches it only where a heading in the scope uses it. Body text stays IBM Plex Sans Arabic, as in the canvas.

## Reason

A global swap in one PR would change every shipped screen, break every visual snapshot and `pnpm tokens:check`, and hide mistakes among thousands of changed pixels. A scope lets the new look prove itself on real screens first, and keeps the engine and the pattern pages stable.

## Alternatives

- Swap the tokens globally now: one big PR, nothing to compare against, hard to roll back.
- Keep teal and redraw the canvas: Merna chose the canvas look.
- Duplicate the components for the workshop: rejected, it is the duplication `jscpd` cannot see.
