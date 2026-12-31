# Plan: #592 The indigo look becomes the default

Source: issue #592, [ADR-407](../decisions/407-workshop-brand.md) stage 2, Merna's screenshots of 2026-12-31. The issue had no plan comment; this plan was written at build time.

## Steps

1. `tokens.json`: the workshop values become the base colours, the `workshop` group goes, a heading family is added, shadows become neutral and fainter. The generator writes `--font-heading` and one heading rule instead of the scoped block. Contrast test on the one app theme.
2. `packages/ui`: hairline edge on `Card`, `Table`, its cards and its skeleton; white secondary button; filled current page in the pagination; Alexandria on the app name and key numbers.
3. `apps/web`: drop the theme scope (`data-brand`, `useBrandOnBody`); give the hand-written cards the same hairline; use `ButtonLink` where the old secondary look was copied by hand.
4. Storybook loads Alexandria, so the baselines show the real headings. Renew all baselines with the `ui-snapshots` workflow as the last push.
5. Docs: ADR-592, ADR-407 status, design system, test cases, CLAUDE.md status.

## Deviations

- `data-brand="workshop"` gets no alias rule: with the values in the base theme an attribute without a rule already does nothing. The attribute and `useBrandOnBody` had no use left, so they are removed.
- The story "Theme/Workshop" compared teal with indigo; there is only one theme now, so it is deleted.
- Input borders stay at 3:1, darker than in the screenshots (ADR-592 item 5).
- Found on the way: `rounded-xl`, `rounded-3xl` and `text-3xl` are not in our scales, so they did nothing (square cards on the photo upload, a page title at body size in the measurement editor). Replaced with `rounded-lg` and `text-2xl`, except in files that #591 is changing. The merged profile of #590 had the same problem and is fixed here too.
- `test:visual:update` now renews every picture (`--update-snapshots=all`). By default Playwright rewrites only pictures over the tolerance, and its colour threshold does not see teal against indigo, so some baselines stayed teal and still passed.
- The sidebar keeps the `WorkshopMark` of #597; the public pages keep the older `Logo`, so there are two marks for now.
- Screens that #590 and #591 are changing in parallel are left to them; they get the colours, fonts and shared components from here.
