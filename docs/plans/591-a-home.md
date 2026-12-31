# Plan: #591 group A, Sidebar and Home fidelity

Source: issue #591 (UI fidelity pass). Targets: `Sidebar.desktop.png`, `Home.desktop.png`; live screenshot `live/home.webp`.

## Scope

## Findings from the comparison

The live screenshot (`home.webp`) is an older build: the current `main` already has the stacked stage bar with legend, the late-payments table and the monthly chart. Those were checked against the render and kept.

## Deviations

- Greeting has no name and the account block has no workshop name or role line: the session carries only the initial (render: "Good morning, Merna", "Atelier Merna / Workshop owner").
- Sidebar has no "Tools" or "Team and permissions" entries and keeps "Fabric stock", "My designs", "Settings", "Admin": those pages are not in the render or not built; no dead links (ADR-442).
- The orders badge uses `bg-accent` with the dark `on-accent` text (contrast), the render uses white text.
- Numerals stay Latin digits as `docs/design/copy.md` says (the render draws Arabic-Indic digits); the number size stays at the 2xl token (the render is larger; a bigger size wraps the money in a 4-column card).
- Late table column header stays "Delay"; the render says "Late since".
- The earlier payments "remind" button needs the order loaded, so it does not appear in my mocked screenshot (unverified here).

## Not verified

Staging with real data; tablet widths between 640 and 1024 px.

## Update (Merna's correction)

The live screenshots are the target look and win over the renders. Because global tokens, fonts and `packages/ui` styling belong to #592, this group changes only local components: the logo mark is a local `WorkshopMark` (no change to `packages/ui` `Logo`), the stat tiles are unchanged, and "Where the orders are now" became five coloured tiles (count and stage name) as in the screenshot, replacing the stacked bar. The date sits under the greeting and the search box is wider. The screenshot's older layout (late payments inside the appointments card, "Delivery today" title) is not copied: the late-payments table and the visit times are shipped features.
