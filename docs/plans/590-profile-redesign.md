# Plan #590 · Workshop profile screen as Merna's reference image

Goal: `/profile` becomes a read view like `docs/design/screens/profile-view.png`, with the existing form behind "Edit". Built with workshop tokens, no hex values from the image.

Files: `apps/web/src/features/workshop-profile` (`ProfileScreen`, `components/ProfileHeader`, `components/ProfileCards`, `components/PortfolioCard`, `model/profile-view`), messages ar/en, e2e `profile-portfolio.spec.ts`, test cases `docs/test-cases/ui/workshop-profile.md`, SRS FR-WS-16.

Steps: header card (cover, tape strip, avatar, chips, actions, stats strip); right column (about, bento gallery); left column (request link card, work details); edit mode = the existing form; 390 px stacks.

## Deviations

- The identity card and the market card are removed (the image has neither; the market is not launched).
- Photo reordering (earlier/later buttons) is removed from the gallery because the image has no such controls; the first photo is the large tile. Its hook `useReorderPortfolio` was dead and is deleted; the API endpoint stays. Follow-up if Merna wants ordering back.
- "Preview as clients see it" opens the existing public request page `/w/{slug}` in a new tab; it is disabled while the request link is off (that page answers 404 then).
- "Edit" opens one edit page with all fields; portfolio add and remove stay in the view.
- Image items with no data source: "Visibility: Private" is a fixed text (nothing is published until the market launches); the "new" badge and the shell sidebar are not part of this issue. Gold tape uses the `saffron` token (orange in the workshop theme).
