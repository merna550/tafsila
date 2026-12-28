# Plan #536 · Measurements screen

## Plan for #536 (plan:sonnet, size:M, build:sonnet, area:web only)

### Findings

- The screen is `apps/web/src/features/measurements/` (new and edit routes share `MeasurementEditor.tsx` -> `components/MeasurementForm.tsx`).
- The "PLACEHOLDER S-XXL (demo values ...)" line is `SizePicker.tsx` printing `t("sizes.chart", { name: chartName })` with the raw chart name from the DB. The migration `20261013120000_default_size_chart.sql` already names the chart "Egyptian women S-XXL ...", so the screenshot came from an older DB row, but the raw name is developer data either way and must not be printed.
- The tips figure is `GuideIllustration.tsx` (stick-body outline), also used by `GuideDialog`/`GuideBody` per field. Marks (ring/line per field) come from `guide/guide-marks.json` + `guide-marks.ts` on a 120x200 box.

### Approach

1. **Ready-size hides the custom groups.** In `MeasurementForm.tsx` render the `FIELD_GROUPS` map only when `mode === "custom"`. The form uses RHF with `shouldUnregister` false (default), so typed values and the picked size survive switching; no new state. In size mode `StartModeTabs` keeps the picker. Save stays enabled from the size's values (`canSave` is unchanged).
2. **Size-chart link.** In `SizePicker.tsx` replace the chart-name line with a text link "فتح جدول المقاسات / Open size chart" to `/size-charts` (locale `Link` from `@/shared/i18n`), `target="_blank" rel="noopener"`. Decision: new tab, because it keeps the unsaved form state with zero persistence code and "back" is closing the tab (a same-tab round trip would need a draft store plus return-URL handling, which is bigger than M and not worth it). The hint text says the tab opens in a new window. Remove the `chartName` prop from `SizePicker`/`StartModeTabs`/`MeasurementForm`/`MeasurementEditor` (nothing else needs it). The picker keeps using the default system chart (`useDefaultSizeChart`); the workshop's own charts are not wired into this picker today (the orders dialog does that via `/measurements/from-chart`); out of scope, noted in Risks.
3. **No developer copy.** Same change removes `measurements.sizes.chart` from `ar.json`/`en.json`. Also grep the screen for any other raw `chart.name` use (none found). `isPlaceholderChartName` stays for the admin banner.
4. **Realistic mannequin.** Rewrite `GuideIllustration.tsx` body as a dress-form: neck cap, shoulders, tapered torso with bust/waist/hip curves, stand pole and base, all in the same 120x200 box and aligned with the rows in `guide-marks.json` (bust y72, waist y100, hip y128, neck y34) so no mark data changes. Fill/stroke use token classes only (`fill-surface`, `stroke-border`, `fill-surface-hover`, `stroke-primary` for the line, `fill-saffron` dot); soft shading with 1 or 2 token gradients/opacity layers, no external image. Highlight a ring as now (front arc solid + back arc dashed for depth). Keep `role="img"` with ar/en `aria-label` (new key `measurements.tips.illustration`, optional per-field label reused from guide). Symmetric, so RTL-safe (no mirroring needed; the marks already centre on x=60).
5. **Highlight follows the focused field.** `MeasurementField.tsx` already registers the input; add an `onFocus`/`onBlur` pass-through (`onFocusField(field)`) and hold `focusedField` in `MeasurementForm` (`useState`), passed to `MeasuringTips` -> `GuideIllustration field={focusedField}`. `field` becomes optional in `GuideIllustration` (no mark when nothing is focused, instead of the current hard-coded "bust"). Blur keeps the last mark (avoids flicker when tabbing).

### Files

Change: `components/MeasurementForm.tsx`, `components/StartModeTabs.tsx`, `components/SizePicker.tsx`, `components/MeasuringTips.tsx`, `components/MeasurementField.tsx`, `components/GuideIllustration.tsx`, `MeasurementEditor.tsx`, `components/measurement-components.test.tsx`, `apps/web/messages/ar.json`, `apps/web/messages/en.json`, `apps/web/e2e/measurements.spec.ts`, `docs/test-cases/ui/31-measurement-form.md`.
Create: nothing new except `docs/decisions/536-ready-size-hides-custom-fields.md` (the new-tab choice and the hidden groups).
No schema, API, migration, OpenAPI or seed change.

### Reuse (checked)

- Locale `Link` from `@/shared/i18n`, `Tabs`, `Button variant="text"` from `@tafsila/ui`: used as is.
- Mannequin: extend `GuideIllustration` (also serves `GuideDialog`, so both get the better figure) instead of a second SVG component; existing marks JSON reused unchanged. A separate component would duplicate the ring/line mark logic.
- Size chart screen `/size-charts` (`features/size-charts`): reused via link, nothing copied.
- Draft/return-URL helpers (`auth-redirects`) are for login redirects only and do not fit form state.

### Test plan

- Unit (`measurement-components.test.tsx`): MeasurementForm in size mode renders no `FieldGroup` (no `name="bust"` box), in custom mode renders all three groups; SizePicker renders the chart link with `href` ending `/size-charts`, `target="_blank"`, and never contains the raw chart name (input name "PLACEHOLDER chart" is absent from the HTML); GuideIllustration with `field="waist"` contains the mark path, with `field` undefined has no dashed path, `aria-label` present in ar and en.
- Interaction (RTL test): focusing the hip box moves the highlight (`data-field="hip"` on the svg).
- e2e `measurements.spec.ts`: size mode -> custom boxes absent, link visible; pick M, switch to custom tab -> boxes appear with M values, edit waist, switch back to size and again -> value kept; no text matching `/PLACEHOLDER|demo values/`. Existing steps that override a box in size mode must first switch to the custom tab (TC-UI-31-02/04/05 flows).
- Visual: Playwright screenshot of the tips panel (ar, en, 390 and 1280 widths) with `E2E_SCREENSHOTS=1`.
- Manual cases (add to `docs/test-cases/ui/31-measurement-form.md`): TC-UI-31-20 ready size hides groups; -21 custom tab shows them and keeps values; -22 chart link opens in a new tab and the form is intact on return; -23 mannequin highlight follows focus (bust, waist, hip, neck); -24 no developer text in ar/en.

### Docs

`docs/test-cases/ui/31-measurement-form.md`, decision file `docs/decisions/536-...md`, `docs/design/copy.md` only if the new link text needs a glossary entry. SRS: FR-MEAS wording check, no ID change expected.

### Risks

- Overrides on top of a size are no longer editable in size mode (by design of the request); the "adjusted/reset" UI still works after switching to custom, where values stay filled. Mitigation: the hint under the picker tells her to use "Custom" to tweak.
- The picker reads the system chart while the link opens the workshop's charts; edits there do not change this picker until the two are unified (separate issue, will propose after build).
- New-tab links can be blocked on some in-app browsers; the link is a normal anchor so it degrades to opening in place.
- Realistic art is subjective; build posts a screenshot to Merna before marking ready (the issue notes a second change may still follow).

### Estimate

Size M (confirmed). Labels stay `build:sonnet`. `needs-interactive.mjs` returned `no`. No `needs:decision`: decisions above are cheap to reverse and are logged in the decision file.

## Deviations

- The groups stay visible in size mode when the set already has adjusted boxes (`changed.length > 0`): an existing set with overrides would otherwise become uneditable.
- Custom tab forgets the size label (existing behaviour), so the "adjusted" marks and reset link appear only for saved sets that already had overrides; the e2e flow was reworked accordingly.
- Playwright screenshot of the tips panel was not added (no Docker, no new snapshots).
