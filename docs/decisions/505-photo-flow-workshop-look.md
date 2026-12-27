# ADR-505 · 2026-12-27 · Photo flow in the workshop look (upload, analysing, review)

**Context:** #505 gives the three photo screens the look of the `PhotoToPattern` board. The board draws only step 2 (review).

**Decision:**

- One shared header (`PhotoFlowHeader`: title, exit link to `/designs`, four steps) on `/designs/new/photos`, `/designs/[id]/analysing` and `/designs/[id]/confirm`. The current step has `aria-current="step"`; done steps show a check and a hidden "done" text, upcoming ones their number. It replaces the two breadcrumbs.
- The header sits inside the workshop shell, not as a full-screen takeover as on the board.
- Steps "measurements" and "pattern" are labels only (the flow has no measurements route; "Next" opens the pattern page, where measurements are chosen). Analysing marks the photo step as current.
- The review is two panes: the uploaded photo (signed URLs from `GET /api/designs/{id}/photos`, refetched every 4 minutes and on focus because they last 5) and the feature rows. A failed list or a broken image shows "Photo not available" and never blocks the rows or "Next". This closes the gap in ADR-342 point 6.
- Feature rows keep explicit "Looks right" and "Change" buttons and the option cards (FR-DES-04), not the board's always-visible chips: confirmation is a rule and chips would hide it. Not-sure rows stay outlined with a text note.
- Not built, no data: boxes drawn on the photo (the analysis returns no coordinates); abaya and "blouse with skirt" (the engine does not draw them, SRS 1.2).

**Reason:** cheap to reverse; no schema, endpoint or data change.
