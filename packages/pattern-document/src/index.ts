/**
 * Public entry of `@tafsila/pattern-document`: opening, editing and undoing (FR-EDIT-01). Safe for a page and the API,
 * because it loads no drafting code; the way to and from the engine is `@tafsila/pattern-document/adapter`.
 */
export * from "./commands";
export * from "./history";
export * from "./import/contract";
export { CONSTRUCTION_LAYER, freeId, isLocked } from "./layers";
export * from "./migrate";
export * from "./nearest-side";
export type { HandleSide } from "./node-edits";
export * from "./outline";
export * from "./placement";
export * from "./shapes";
export * from "./snap";
