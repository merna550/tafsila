/**
 * Entry `@tafsila/pattern-document/import`: turns the plain data of an SVG file into a document (FR-EDIT-10, issue #551).
 * It loads the engine and `svgpath`, so only the editor worker imports it (dependency-cruiser checks the web app).
 */
export { readSvgDrawing } from "./svg/read";
export { makeImportDocument } from "./to-document";
