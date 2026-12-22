## Plan for #499 (plan:sonnet, build:sonnet, size M)

### Findings (current state)

- `/settings` lives in `(dashboard)/settings`, whose layout draws the old top bar (`AppNav` + `px-4 py-6`). `SettingsScreen` has a `<main max-w-3xl>`, h1, `AccountCard`, `DisplayCard`, `DeleteAccountCard`, `SignOut`.
- Admin lives in `(admin)` (`layout.tsx` + `admin/{page,users,users/[id],sizes,fabrics,fabrics/new,fabrics/[id],fabric-rules}`). The layout does the guard (signed-out -> `/sign-in?next=%2Fadmin%2Fusers`, signed-in non-admin -> `notFound()`), then renders `AppNav` + `AdminFrame` (dark title bar "Admin panel" + side menu users/sizes/fabrics).
- Workshop area = `(workshop)` group: `requireSignedIn()` + `WorkshopShell` (`data-brand="workshop"`, also set on `<body>` for portals). `AppFrame` drops its own top bar for paths in `WORKSHOP_PATHS` (`features/workshop-shell/nav.ts`). The sidebar already has "Settings" and (admins) "Admin" entries; they only point to pages still in the old frame.
- Proxy guard (`shared/auth/access-guard.ts`) already protects `/settings` and `/admin`; no change.

### Approach

1. Move routes, URLs unchanged: `(dashboard)/settings` -> `(workshop)/settings`; whole `(admin)/admin/**` -> `(workshop)/admin/**`. Delete the `(admin)` group.
2. **Admin guard** (what `AdminFrame`'s layout did): new `(workshop)/admin/layout.tsx` with only the guard: `getSessionUser()` null -> redirect to `/sign-in?next=%2Fadmin%2Fusers`; `getSessionRole() !== "admin"` -> `notFound()`; else render children. The parent `(workshop)/layout.tsx` already supplies shell + `isAdmin` for the sidebar entry. Role still comes from the token (<= 1 h old), API + DB re-check (unchanged comment). Note: the parent layout's `requireSignedIn()` redirects without `?next`; in practice the proxy guard redirects signed-out visitors first (with `next`), so the e2e redirect test stays valid; the layout check is the second line of defence.
3. `WORKSHOP_PATHS` += `"/settings"`, `"/admin"` so `AppFrame` shows no old top bar. Sidebar items unchanged (`ADMIN_NAV_ITEM` href `/admin/users`, active on `/admin`).
4. **Settings look**: restyle `SettingsScreen` inside the shell: PageHeader title, cards "My account" (name + save, phone row with verified Badge), "Display" (language toggle; cm; inches shown disabled with "coming soon"), new `WorkshopCard` (link to `/profile`), new `PlanNote` (workshop features free for now, ADR-456), "Delete account" card with danger border (`border-danger` token). Same hooks/API/dialog; sign-out kept (the sidebar has no sign-out).
5. **Admin look**: replace `AdminFrame` with `AdminTabs` in `features/admin-shell` (PageHeader "Admin" + three tab links: Users `/admin/users`, System size chart `/admin/sizes`, Fabric rules `/admin/fabrics` also active on `/admin/fabric-rules` and `/admin/fabrics/*`), rendered by `(workshop)/admin/layout.tsx` above `children`. Each admin screen drops its own top-level PageHeader title where it duplicates the "Admin" heading (keep action buttons). Users tab: keep `AdminStatTiles` (4 tiles), `AdminUsersToolbar` (search + all/verified/not-verified), table wrapped in `overflow-x-auto` for phone. Size chart and fabric rules screens unchanged in content.
6. Tokens only, ar/en via `messages/{ar,en}.json` (`settings.workshop.*`, `settings.plan.*`, `settings.display.inches*`, `admin.tabs.*`; remove `admin.badge`, `admin.backToSite`, `admin.nav.*` once unused). Logical properties for RTL.

### Files

- Move: `app/[locale]/(dashboard)/settings/page.tsx`; `app/[locale]/(admin)/admin/**` -> `(workshop)/...`
- Create: `(workshop)/admin/layout.tsx`; `features/admin-shell/AdminTabs.tsx`; `features/settings/components/WorkshopCard.tsx`, `PlanNote.tsx`
- Change: `features/settings/SettingsScreen.tsx`, `AccountCard`, `DisplayCard`, `DeleteAccountCard`; `features/admin-shell/index.ts`; `features/workshop-shell/nav.ts`; `AdminUsersScreen.tsx` (+ table wrapper), `AdminSizesScreen.tsx`, `AdminFabricsScreen.tsx`, `AdminFabricRulesScreen.tsx` (header de-dup); messages ar/en.
- Delete: `app/[locale]/(admin)/layout.tsx`, `features/admin-shell/AdminFrame.tsx` (nothing else uses `AdminFrame`/`ADMIN_SECTIONS`; checked by grep).
- No schema, migration or API change.

### Reuse

- `WorkshopShell`, `requireSignedIn`, `getSessionRole`, `workshopSections`/`ADMIN_NAV_ITEM`: reused as is.
- `PageHeader`, `StatTile`, `Badge`, `Table` from `@tafsila/ui`; all existing settings hooks/dialog and admin-users hooks/columns reused.
- `AdminTabs` is new: `CatalogueTabs` (admin-fabrics) is the same pill-link pattern but fixed to fabrics/rules; extending it would bend it. Build `AdminTabs` with the same classes and keep `CatalogueTabs` as the fabrics/rules sub-switch (alternatively extract a shared `LinkTabs` into `packages/ui` if `Tabs` there is not link-based: builder checks `packages/ui/src/tabs.tsx` first and reuses it if it fits).
- `WorkshopCard`/`PlanNote` are new: no existing card links to the profile or shows the free-plan note; they follow `AccountCard` structure.

### Effect of removing the old admin frame

- `AdminFrame.tsx` has no unit test of its own; `AppNav.test.tsx` (admin link) stays valid: `AppNav` still serves `(dashboard)`.
- `nav.test.ts`: add cases `/settings` and `/admin/users` are workshop paths, `/administrator` is not.
- `WorkshopShell.test.tsx`: add: admin sees the Admin entry active on `/admin/sizes`; settings entry active on `/settings`.
- `settings-components.test.tsx`: update for new cards (phone verified badge, inches disabled, danger card, workshop link to `/profile`).
- `admin-fabrics.test.tsx`, user-view/verified-filter tests: model/logic tests, expected unchanged.
- e2e `admin.spec.ts` / `admin-fabrics.spec.ts`: headings `t.admin.users.title` must still exist (use the tab/heading names); non-admin test expects the 404 heading (now rendered inside the workshop `not-found.tsx`; assertion unchanged). Add: tabs navigate between the three pages. `settings.spec.ts`: reaches `/settings` via the dashboard nav link, unchanged; add an assertion that the workshop shell (`data-testid=workshop-shell`) wraps it.
- Visual: there are no Playwright `toHaveScreenshot` baselines for these pages (grep of `e2e`). Visual evidence = screenshots (ar+en, desktop+phone) attached to the PR, compared to the canvas; add a Storybook/story only if the builder adds new presentational components to `packages/ui` (none planned).

### Test plan

- Unit: `nav.test.ts`, `WorkshopShell.test.tsx`, `AdminTabs` (active tab on `/admin/fabric-rules`, `aria-current`), settings components (inputs: verified phone -> badge; unverified -> verify link; inches -> disabled), `AdminUsersScreen` render with 0 and N users.
- E2E: save name persists; language switch; delete account flow; admin sees stats + table, search "pro@tafsila" -> 1 row, filter pressed; size grid dirty/invalid/save; fabric catalogue; non-admin -> 404, no Admin link; signed-out `/admin/users` -> sign-in; phone-width: users table scrolls sideways (`scrollWidth > clientWidth` on the wrapper).
- Manual (draft): TC-SETTINGS-499-01 settings inside workshop shell, Settings item active; -02 save name; -03 language ar/en keeps RTL/LTR; -04 delete account danger card; -05 plan note + profile link; TC-ADMIN-499-01 admin tabs; -02 users filters; -03 phone-width table scroll; -04 non-admin gets 404; -05 sidebar Admin only for admins.

### Docs to update

`docs/test-cases/admin/*` and a settings test-case file, `docs/frontend/README.md` (areas/shell list), `docs/CONTEXT_MAP.md` if admin rows name `(admin)`, SRS FR-ADM/FR-WS references, M10 brief. Decision file `docs/decisions/499-admin-settings-in-workshop-shell.md` (below).

### Decisions (cheap to reverse, no `needs:decision`)

1. Admin pages move under `(workshop)/admin` with a guard-only layout; URLs unchanged.
2. "Fabric rules" tab covers `/admin/fabrics` (+ new/edit) and `/admin/fabric-rules`; the existing fabrics/rules sub-tabs stay inside it.
3. Inches option shown as disabled "coming soon" (as in the design), not wired.
4. Sign-out stays on the settings page.

### Risks

- Non-admin 404 now renders inside the workshop shell: acceptable, the Admin link is hidden for them and no admin data is rendered; covered by e2e.
- Signed-out redirect `next` param: proxy guard sets it first; verified by existing e2e.
- Admin tables on phone width: wrapper `overflow-x-auto`, checked by e2e at phone project.
- Nested `PageHeader`/h1 duplication: one h1 per page ("Admin" in layout, tab content uses h2) so e2e queries by `level:1` need updating where they assert the users title.

### Estimate

size:M, build:sonnet (labels correct). `node scripts/needs-interactive.mjs` on the touched shell/settings files: `no`. Depends on #407 (theme, done).

---

_Generated by [Claude Code](https://claude.ai/code)_

## Deviations

- Added `AdminSectionHeader` (h2 title row, in `features/admin-shell`) so each admin page keeps its actions while the layout owns the single h1 "Admin".
- The tab strip is a link nav (`AdminTabs`), not the Radix `Tabs` of `packages/ui` (that one switches panels on one page, not routes).
- The users table already scrolls sideways (`Table` wraps itself in `overflow-x-auto`), so no extra wrapper was added.
