# Workshop canvas (تفصيلة · إدارة شغل الخيّاط)

A copy of Merna's second design canvas on claude.ai, synced 2026-11-21. 34 boards covering
the **workshop-management** side of Tafsila: orders, clients, measurements, payments,
reports, team, pattern library, tools and the tailor's public profile.

> **These designs are NOT approved to build from yet.** See "Open decision" below.
> The approved, build-from designs are in [`../screens/`](../screens/). Nothing here
> supersedes them.

## How this differs from `../screens/`

`../screens/` holds the M1/M3/M4 designs for the product that is **already built**: photo →
AI analysis → DesignSpec → engine → pattern → fabric → projector/cut.

This canvas is the **business layer around that product** — running a tailoring workshop as
a business. The two overlap on four screen names (`Main`, `Clients`, `ClientProfile`,
`Measurements`), but they are different screens for different jobs, not newer versions.
Where a board here needs a pattern (`GeneratePattern`, `PhotoToPattern`, `PrintPDF`,
`Library`), it is calling into the product that `../screens/` describes.

## Open decision: the brand does not match the code

This canvas uses a different palette and type stack from the shipped design system:

|                 | Shipped (`packages/ui/src/tokens.css`) | This canvas          |
| --------------- | -------------------------------------- | -------------------- |
| primary         | `#0E6B65` teal                         | `#4338CA` indigo     |
| ink             | `#2A2220` warm                         | `#1C1F33` cool       |
| page background | `#FBF7F1`                              | `#F5F3EF`            |
| accent          | `#EBA83F` amber                        | `#E4572E` coral      |
| headings        | IBM Plex Sans Arabic                   | Alexandria           |
| body            | IBM Plex Sans Arabic                   | IBM Plex Sans Arabic |

`pnpm tokens:check` and the ESLint rules reject raw hex in features, so a screen built
literally from these files **fails CI today**. Before any of this is built, Merna decides:

1. **Rebrand** — the indigo/Alexandria system replaces the teal one. Then the tokens, the
   32 approved screens, the built M1/M3/M4 UI, the logo and every visual snapshot change.
   That is a milestone of its own, not a sync.
2. **Keep teal** — these boards get re-drawn against the existing tokens before they are
   built, and this folder stays a layout and flow reference only.

Until that is decided, read these files for **layout, flow, states, copy and information
architecture** — not for colour or type.

## Stage and payment colours

The stage colours (`Main.dc.html`) are semantic and consistent across every board:
waiting-deposit `#D99400`, measuring/pattern `#3B6FF0`, cutting/sewing `#7C5CF0`,
fitting `#E2558C`, ready `#14A894`, delivered `#3F9142`. Payment state is a rectangle,
stage is a pill with a dot — never mixed. These survive either brand decision, because they
carry meaning rather than identity.

## Reading a board

Same format as `../screens/` — plain RTL HTML with inline styles. `<sc-for>` repeats its
child over the sample data in `renderVals()` at the bottom of each file; that data is
**sample only**, never seed or fixture data. `support.js`, `<x-dc>` and `<helmet>` belong
to the canvas tool and are ignored. `<dc-import name="Sidebar">` pulls in `Sidebar.dc.html`.
Links between files show the navigation flow, not routes.

Images referenced by a board live in `images/` (the mannequin used on the measurement
screens). On the canvas these are hosted assets; the paths here are rewritten to relative
files so the boards render from a clone.

`canvas.json` keeps the board positions, the Arabic title of each board, and the section
headings — it is the map of how the canvas is laid out.

## Boards

**Identity and shared parts** — `Main` (logo, palette, stage colours, type), `Sidebar`,
`Components`, `Logos` (6 logo proposals, undecided).

**Day and orders** — `Home`, `Orders` (kanban), `OrderDetail`.

**Clients and measurements** — `Clients`, `ClientProfile`, `Measurements`.

**Size charts, money, reports** — `SizeCharts`, `Payments`, `Reports`, `ReportPrint` (A4).

**Team, library, tools, profile** — `Team`, `Library`, `Tools`, `Profile`.

**Overlays (عند الضغط)** — `NewOrder`, `IncomingRequests`, `StageChange`, `WhatsApp`,
`NewClient`, `ImportContacts`, `NewMeasurement`, `GeneratePattern`, `RecordPayment`,
`NewSizeChart`, `AutoGrade`, `InviteMember`, `NewPattern`, `PhotoToPattern`, `PrintPDF`,
`PortfolioPick`.

## Keeping this in sync

The canvas on claude.ai is the source of truth. When a board changes there, update the copy
here in the same PR as any code that depends on it, exactly as `../screens/README.md`
requires. There are no `.desktop.png` / `.mobile.png` renders yet; add them when these
boards become build-from designs.

## Rendered pictures (`renders/`)

`renders/` holds a picture of every board, drawn from the `.dc.html` files in this folder:

- `<Board>.desktop.png` — 1280 px wide, full height
- `<Board>.mobile.png` — 390 px wide, full height; only for boards that reflow
  (`expand: "fill"` in `canvas.json`). Fixed-width boards — the overlays, `ReportPrint`,
  `Main`, `Components`, `Logos`, `Sidebar` — do not reflow, so they have a desktop picture only.

**Look at the picture first to understand a screen, then read the `.dc.html` for exact
values.** If the two disagree, the `.dc.html` wins: it is the file synced from the canvas.

`images/` is a different thing — assets the boards themselves reference (the mannequin on the
measurement screens), not pictures of screens.

### Regenerating

```bash
node scripts/shoot-canvas.mjs docs/design/workshop-canvas docs/design/workshop-canvas/renders
```

A plain screenshot of a board file shows an empty page: the boards rely on `<x-dc>`/`<helmet>`
wrappers, `{{...}}` lookups, `<sc-for>` repeats and `<dc-import>` includes being resolved by
the canvas tool at runtime. `scripts/shoot-canvas.mjs` reimplements just that much and draws
each board in Chromium through Playwright, which the repo already has.

Alexandria and IBM Plex Sans Arabic come from Google Fonts in the board files, which a sandbox
usually blocks; without them the layout is still correct but the type falls back to a system
face. To render with the real faces:

```bash
mkdir -p .tmp/canvas-fonts && cd .tmp/canvas-fonts
npm install @fontsource/alexandria@5.2.5 @fontsource/ibm-plex-sans-arabic@5.2.5
cd - && CANVAS_FONTS=.tmp/canvas-fonts node scripts/shoot-canvas.mjs \
  docs/design/workshop-canvas docs/design/workshop-canvas/renders
```

Re-run it whenever a board changes, in the same PR as the board.
