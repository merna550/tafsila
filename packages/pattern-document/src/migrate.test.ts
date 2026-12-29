/** Opening stored documents: the frozen version 1 file, other versions and broken content. */
import { readFileSync } from "node:fs";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { openPatternDocument, PatternDocumentError } from "./migrate";

/** A stored version 1 document. Never edit the file: it proves that old documents still open. */
const stored: unknown = JSON.parse(
  readFileSync(new URL("./test-support/document-v1.json", import.meta.url), "utf8"),
);

/**
 * Freezes a JSON value and everything in it.
 *
 * @param value - The value.
 * @returns The same value.
 */
function deepFreeze<T>(value: T): T {
  if (value instanceof Object) Object.values(Object.freeze(value)).forEach(deepFreeze);
  return value;
}

/**
 * The error of opening a value.
 *
 * @param raw - The value.
 * @returns The error.
 */
function refusal(raw: unknown): PatternDocumentError {
  try {
    openPatternDocument(raw);
  } catch (error) {
    if (error instanceof PatternDocumentError) return error;
    throw error;
  }
  throw new Error("The document was opened");
}

describe("openPatternDocument", () => {
  it("opens the frozen version 1 document as it is, without changing the input", () => {
    const before = JSON.stringify(stored);
    expect(openPatternDocument(deepFreeze(stored))).toEqual(JSON.parse(before));
  });

  it("refuses a newer document and leaves it as it is", () => {
    const newer = deepFreeze({ ...squareDocument, schemaVersion: 2, future: { a: 1 } });
    expect(refusal(newer).code).toBe("DOCUMENT_TOO_NEW");
    expect(newer).toEqual({ ...squareDocument, schemaVersion: 2, future: { a: 1 } });
  });

  it.each([
    ["version 0", { ...squareDocument, schemaVersion: 0 }],
    ["a text version", { ...squareDocument, schemaVersion: "1" }],
    ["half a version", { ...squareDocument, schemaVersion: 1.5 }],
    ["no version", { ...squareDocument, schemaVersion: undefined }],
    ["null", null],
    ["nothing", undefined],
    ["a list", []],
    ["a text", "document"],
  ])("refuses %s as an unknown version", (_name, raw) => {
    expect(refusal(raw).code).toBe("DOCUMENT_VERSION_UNKNOWN");
  });

  it("names every broken rule of invalid content", () => {
    const [piece] = squareDocument.pieces;
    const edges = piece!.edges.map((e, i) => (i === 1 ? { ...e, toNode: "gone" } : e));
    const error = refusal({ ...squareDocument, pieces: [{ ...piece, layerId: "x", edges }] });
    expect(error.code).toBe("DOCUMENT_INVALID");
    expect(error.issues).toEqual([
      { path: "pieces.0.edges.1", message: "EDGE_NODE_MISSING" },
      { path: "pieces.0", message: "LAYER_MISSING" },
    ]);
  });

  it("upgrades an older document step by step", () => {
    const { title, ...rest } = squareDocument;
    const old = deepFreeze({ ...rest, schemaVersion: -1, heading: title });
    const steps: number[] = [];
    const opened = openPatternDocument(old, {
      [-1]: ({ heading, ...doc }) => {
        steps.push(-1);
        return { ...doc, name: heading };
      },
      0: ({ name, ...doc }) => {
        steps.push(0);
        return { ...doc, title: name };
      },
    });
    expect(steps).toEqual([-1, 0]);
    expect(opened).toEqual(squareDocument);
  });
});
