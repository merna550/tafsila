// Files in apps/web/src that may keep a hand-styled <button className> (rule in eslint-rules/frontend.mjs).
// Add a file only when Button, IconButton and Chip cannot do the job, with a one-line reason.
// Each entry is a whole-row or custom-surface button, not a pill or a text action.

const FEATURES = "apps/web/src/features";

/** Files exempt from the button rule, each with the reason it cannot use the shared components. */
export const BUTTON_ALLOWLIST = [
  {
    file: `${FEATURES}/design-picker/components/SectionNav.tsx`,
    reason: "Step navigation: a full-width row with a numbered status badge, not a pill.",
  },
  {
    file: `${FEATURES}/direct-cut/components/CutPieceList.tsx`,
    reason: "A selectable row with the piece name and its progress side by side.",
  },
  {
    file: `${FEATURES}/measurements/components/FieldGroup.tsx`,
    reason: "Accordion header that spans the card (heading, summary and chevron).",
  },
  {
    file: `${FEATURES}/pattern-editor/components/PieceBrowser.tsx`,
    reason: "A selectable row with the piece name and how many to cut side by side.",
  },
  {
    file: `${FEATURES}/pattern-viewer/components/ReportRow.tsx`,
    reason: "The whole check row is the button that selects its pieces.",
  },
  {
    file: `${FEATURES}/pricing/components/MarginCard.tsx`,
    reason: "Toggle on the dark summary band; the shared look has no light-on-dark variant.",
  },
  {
    file: `${FEATURES}/projector/components/PieceSwitcher.tsx`,
    reason: "Rows on the dark projector panel; the shared look has no light-on-dark variant.",
  },
  {
    file: `${FEATURES}/projector/components/ProjectorToolbar.tsx`,
    reason: "Round colour swatches with no text; a swatch is not a button look.",
  },
  {
    file: `${FEATURES}/size-charts/components/SizeChartList.tsx`,
    reason: "A chart card (name and meta) that is the button.",
  },
];
