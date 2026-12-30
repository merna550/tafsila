/** Shared hand-made pattern document for tests of the pattern editor (issue #548). */
import type { PatternDocument } from "@tafsila/schemas";

/**
 * One 200 x 300 mm piece drawn by hand. Its outline starts in the middle of the top, so the `top` edge crosses the
 * start node; the right side is a curve that bulges 30 mm outwards; the left side is a fold.
 */
export const squareDocument: PatternDocument = {
  format: "tafsila.pattern-document",
  schemaVersion: 2,
  unit: "mm",
  title: "Square",
  sizeLabel: "M",
  origin: { kind: "blank" },
  settings: { seamAllowanceMm: { side: 15, neckline: 10, armhole: 10, hem: 30, other: 15 } },
  variables: [],
  layers: [
    { id: "pieces", name: "Pieces", visible: true, locked: false, kind: "pieces" },
    { id: "construction", name: "Construction", visible: true, locked: false, kind: "construction" },
  ],
  references: [],
  pieces: [
    {
      id: "square",
      layerId: "pieces",
      name: { ar: "مربع", en: "Square" },
      cut: { quantity: 1, onFold: true, mirror: false, fabric: "main" },
      placement: { x: 0, y: 0, rotationDeg: 0 },
      nodes: [
        { id: "top-middle", at: { x: 100, y: 0 }, type: "corner" },
        { id: "top-right", at: { x: 200, y: 0 }, out: { x: 240, y: 100 }, type: "corner" },
        { id: "bottom-right", at: { x: 200, y: 300 }, in: { x: 240, y: 200 }, type: "corner" },
        { id: "bottom-left", at: { x: 0, y: 300 }, type: "corner" },
        { id: "top-left", at: { x: 0, y: 0 }, type: "corner" },
      ],
      edges: [
        { id: "side", fromNode: "top-right", toNode: "bottom-right", kind: "side" },
        { id: "hem", fromNode: "bottom-right", toNode: "bottom-left", kind: "hem" },
        { id: "fold", fromNode: "bottom-left", toNode: "top-left", kind: "fold" },
        { id: "top", fromNode: "top-left", toNode: "top-right", kind: "other" },
      ],
      notches: [
        { id: "middle", edgeId: "top", from: "start", atMm: 150 },
        { id: "low", edgeId: "side", from: "end", atMm: 50 },
      ],
      grainLine: [
        { x: 60, y: 60 },
        { x: 60, y: 240 },
      ],
      darts: [],
      marks: [],
      labels: [],
      bodyLines: [],
    },
  ],
  lines: [],
  guides: [],
};
