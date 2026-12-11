# Plan #408 · Workshop app shell

Plan comment: [issue #408](https://github.com/merna550/tafsila/issues/408#issuecomment-7622136930).

**Reuse:** `AppShell` in `packages/ui` gets a `variant="sidebar"` (dark column with brand, navigation and account block; a bar on top on mobile) instead of a second shell. Paths come from the existing `NAV_ITEMS` (`shared/layout`), so `/clients` is written once. The session check that `(dashboard)/layout.tsx` had inline is extracted to `requireSignedIn` and both layouts use it.

**Files:** `packages/ui/src/app-shell.tsx` (+ test), `apps/web/src/features/workshop-shell/` (`WorkshopShell`, `nav`), `apps/web/src/app/[locale]/(workshop)/layout.tsx`, `AppFrame.tsx`, `shared/auth/require-session.ts`, `messages/{ar,en}.json`.

## Deviations

- The plan said `/clients/**` moves into the `(workshop)` group in #409. It moves here, because a shell with no page cannot be seen or verified; URLs do not change, and the pages themselves are untouched until #409 restyles them.
- `AppFrame` (the root frame) draws no top bar for workshop paths (`isWorkshopPath`), because the workshop frame has its own. The list of paths lives in `features/workshop-shell/nav.ts`; each workshop issue adds its prefix there.
- No icons in the sidebar: `packages/ui` has no icons for these entries yet. They come with the screens that need them.
