# Plan #517: motion tokens, reduced motion, overlays

Approved plan comment: https://github.com/merna550/tafsila/issues/517#issuecomment-8120393876

CSS only, no new dependency. Tokens: ease changed to `cubic-bezier(.2,.8,.2,1)`, keyframes and `animate-*` utilities in `tokens.css`. Dialog, Sheet (per side, RTL mirrored), Select, Tooltip and Toast animate from Radix `data-state`. One global reduced-motion block. Tests: `motion.test.ts`, `e2e/motion.spec.ts`. Split: press/hover/sidebar/indicator is #520, Reveal/count-up/skeletons is #521.

## Deviations

None. Note: `stories.spec.ts` snapshots use `animations: "disabled"`, which fast-forwards finite animations to their end state, so the final frames equal the old ones; no baseline should change because of this PR.
