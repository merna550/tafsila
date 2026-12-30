/**
 * Public entry of `@tafsila/pattern-document`: opening, editing and undoing (FR-EDIT-01). Safe for a page and the API,
 * because it loads no drafting code; the way to and from the engine is `@tafsila/pattern-document/adapter`.
 */
export * from "./commands";
export * from "./history";
export * from "./import/contract";
export * from "./hidden-pieces";
export { CONSTRUCTION_LAYER, freeId, isLayerHidden, isLocked, layerToDrawOn } from "./layers";
export * from "./migrate";
export * from "./nearest-side";
export type { HandleSide, NodePath, PathShape } from "./node-edits";
export * from "./outline";
export { pieceMiddle } from "./piece-edits";
export * from "./placement";
export * from "./shapes";
export * from "./snap";
export * from "./snap-piece";
