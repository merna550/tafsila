# 591 group E: reports and settings screens

Part of #591 (UI fidelity pass). Target: Merna's screenshots `live/reports.png` and `live/settings.png` (they win over the older render `Reports.desktop.png` and the board `Main.dc.html` where they differ). Global tokens, fonts and `packages/ui` styling are out of scope (#592).

## Plan

Reports (`/reports`):

- Two columns: the form card (kind cards stacked in one column, client, from and to side by side, period chips, include checkboxes) and, beside it, a grey panel with the report sheet; the print and WhatsApp buttons sit under the sheet (print is the primary button).
- The preview draws as soon as the form is valid (no "preview" button); an empty page with a hint shows before that.
- Previous reports stay as a card under both columns.

Settings (`/settings`):

- Four sections, each with its heading and one line at the start and a card of rows beside it: account (name with its save button, phone), display (language, unit), workshop (profile link, plan with a "free" badge), account (sign out, delete).
- Page description under the title. Sign out is a row of the last card; it is a plain button, so no focus box appears around it.

## Deviations

- The render's fourth report kind ("team production"), the "measurements" and "workshop logo" include boxes and the "preview" button do not exist in the product; not invented. The screenshot has none of them either.
- The previous-reports card is not in the screenshot; kept (under the columns) so the list and its links stay reachable.
- The preview used to need a button press; it is now live, so `data-action="preview"` and `reports.actions.preview` are removed and the e2e specs no longer press it.
- Settings: if the profile fails to load, the sign-out row is not shown (it lives in the loaded content); the sidebar account block is unchanged.
- The phone row shows "not verified" next to the number with a "verify" button; the screenshot only shows the verified state for this user.
- Not changed: `Card`, `Chip`, `SegmentedControl` global looks (#592); the chips here are made smaller with local classes.

## Unverified

- e2e specs were edited, not run (no Supabase here); unit tests, typecheck and screenshots in ar/en at 1280 and 390 px were checked with a mocked API.
