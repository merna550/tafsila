# Workshop canvas (تفصيلة · إدارة شغل الخيّاط)

39 boards covering the **workshop-management** side of Tafsila: orders, clients,
measurements, payments, reports, team, pattern library, tools and the tailor's public profile.
34 were synced from Merna's second design canvas on claude.ai (2026-11-21); 5 were added in this
repo (see "Boards added in the repo" below) and exist nowhere else.

> **Brand decided, nothing built yet (2026-12-11).** Merna chose the indigo / Alexandria brand
> from this canvas, rolled out in two stages: a scoped workshop theme first (#407), then the
> whole app. Each screen is built by its own issue; until an issue says so, a board here is a
> reference, not an approved build-from design. The approved designs for the shipped product
> are in [`../screens/`](../screens/); nothing here supersedes them.
>
> Built: SignIn, SignUp and ForgotPassword (#501).

## How this differs from `../screens/`

`../screens/` holds the M1/M3/M4 designs for the product that is **already built**: photo →
AI analysis → DesignSpec → engine → pattern → fabric → projector/cut.

This canvas is the **business layer around that product** — running a tailoring workshop as
a business. The two overlap on four screen names (`Main`, `Clients`, `ClientProfile`,
`Measurements`), but they are different screens for different jobs, not newer versions.
Where a board here needs a pattern (`GeneratePattern`, `PhotoToPattern`, `PrintPDF`,
`Library`), it is calling into the product that `../screens/` describes.

## Brand: indigo replaces teal (staged)

This canvas uses a different palette and type stack from the shipped design system. The
shipped tokens stay in force everywhere outside the workshop theme until stage 2:

|                 | Shipped (`packages/ui/src/tokens.css`) | This canvas          |
| --------------- | -------------------------------------- | -------------------- |
| primary         | `#0E6B65` teal                         | `#4338CA` indigo     |
| ink             | `#2A2220` warm                         | `#1C1F33` cool       |
| page background | `#FBF7F1`                              | `#F5F3EF`            |
| accent          | `#EBA83F` amber                        | `#E4572E` coral      |
| headings        | IBM Plex Sans Arabic                   | Alexandria           |
| body            | IBM Plex Sans Arabic                   | IBM Plex Sans Arabic |

`pnpm tokens:check` and the ESLint rules reject raw hex in features, so a screen built
literally from these files **fails CI**. Build against the tokens (issue #407 adds the
indigo workshop theme as tokens), never against the hex values in a board.

Merna decided on the rebrand: stage 1 scopes the indigo theme to the workshop area
(`data-brand="workshop"`); stage 2 makes it the default for the whole app and renews every
visual snapshot. The pattern engine and its output are not touched by either stage.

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

## Boards added in the repo

`FitCorrections` (what was pinned at the fitting, fed back into the pattern), `FabricStock`
(stock and what each leftover could still make), `Pricing` (cost build-up and margin),
`Capacity` (can this order be accepted for that date) and `ClientApproval` (agree the spec
before cutting) were drawn while reviewing the workflow. They are **proposals**, not Merna's
design. Issue #410 decided: `FitCorrections`, `ClientApproval`, `Pricing` and `FabricStock` stay
(FR-WS-20 to FR-WS-25), `Capacity` is dropped for now. Every board's requirement and issue is in the
[M10 brief](../../milestones/M10-workshop-management.md#board-map) ([ADR-410](../../decisions/410-workshop-milestone.md)).

## Keeping this in sync

For the 34 synced boards the canvas on claude.ai is the source of truth: when one changes
there, update the copy here in the same PR as any code that depends on it, exactly as
`../screens/README.md` requires. The 5 boards above exist only here, so this folder is their
source. Re-render the pictures (below) whenever a board changes.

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
