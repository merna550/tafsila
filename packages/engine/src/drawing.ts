/**
 * Public entry `@tafsila/engine/drawing`: the few geometry functions the pattern editor page needs while something is
 * drawn (issue #552). It loads no drafting code; `.dependency-cruiser.cjs` guards that.
 */
export { defaultGrainLine } from "./finishing/default-grain-line";
export { intersectSegments } from "./geometry/intersect";
export { samplePath } from "./geometry/path";
export { bbox, bboxOverlap, pointInPolygon, type BBox } from "./geometry/polygon";
