# ADR-499 · 2026-12-22 · Settings and admin inside the workshop shell

Issue: #499 · Part of M10 (ADR-410)

1. **Admin pages move under `(workshop)/admin`** with a guard-only layout (signed-out to sign-in, non-admin to 404, tabs above the page). URLs are unchanged; the old `(admin)` group and `AdminFrame` are removed. Supersedes point 2 of [32b](32b-mini-admin-web.md) for the layout location only; the three gate layers stay.
2. **"Fabric rules" tab** covers `/admin/fabrics` (also new/edit) and `/admin/fabric-rules`; the fabrics/rules sub-tabs stay inside it.
3. **Inches** are shown as a disabled "coming soon" option, not wired.
4. **Sign-out stays on the settings page** (the sidebar has none).
5. One h1 per admin page ("Admin" from the layout); each tab page uses an h2.
