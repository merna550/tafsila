/** The limits of an imported file, in one place (issue #551). They keep a hostile file from freezing the page or the worker. */

/** Limits checked on the page, before and just after the file is parsed. */
export const IMPORT_FILE_LIMITS = {
  /** Largest file, in bytes; checked before it is read. */
  bytes: 2_000_000,
  /** Most `<` characters, counted before parsing. */
  tags: 60_000,
  /** Most elements after parsing. */
  elements: 20_000,
  /** Deepest element; the root is level 1. */
  depth: 64,
} as const;

/** Limits checked in the worker. */
export const IMPORT_GEOMETRY_LIMITS = {
  /** Most path commands of the whole file. */
  commands: 60_000,
  /** Most points the closed lines are measured with: curves that swing far need many, and all are held in memory. */
  measuredPoints: 500_000,
  /** Most closed lines that are large enough to be a piece. */
  closedLines: 100,
  /** Most nodes of one imported piece. */
  nodesPerPiece: 2000,
  /** Most nodes of one imported document. */
  nodes: 3000,
} as const;

/** Longest time the worker may spend on one import request, in ms; it is stopped after that. */
export const IMPORT_TIME_LIMIT_MS = 10_000;
