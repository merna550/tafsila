/** Opening stored documents: the frozen version 1 file, other versions and broken content. */
import { readFileSync } from "node:fs";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { toPatternResult } from "./adapter";
import { openPatternDocument, PatternDocumentError } from "./migrate";

/**
 * Reads a frozen stored document. Never edit these files: they prove that old documents still open.
 *
 * @param version - Its format version.
 * @returns The parsed JSON.
 */
const stored = (version: 1 | 2): Record<string, unknown> =>
  JSON.parse(
    readFileSync(new URL(`./test-support/document-v${version}.json`, import.meta.url), "utf8"),
  ) as Record<string, unknown>;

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
  it("opens the frozen version 1 document with the same pieces and a construction layer, without changing the input", () => {
    const old = deepFreeze(stored(1));
    const opened = openPatternDocument(old);
    expect(opened).toEqual({
      ...old,
      schemaVersion: 2,
      layers: [
        ...(old["layers"] as object[]),
        { id: "construction", name: "construction", visible: true, locked: false, kind: "construction" },
      ],
      lines: [],
      guides: [],
    });
    expect(old).toEqual(stored(1));
    expect(toPatternResult(opened).validation.status).not.toBe("fail");
  });

  it("opens the frozen version 2 document as it is", () => {
    expect(openPatternDocument(deepFreeze(stored(2)))).toEqual(stored(2));
  });

  it("adds no second construction layer, and takes a free id when the usual one is used", () => {
    const layer = { id: "pieces", name: "Pieces", visible: true, locked: false, kind: "pieces" as const };
    const upgrade = (layers: readonly object[]): object[] =>
      openPatternDocument({ ...stored(1), layers }).layers.map(({ id, kind }) => ({ id, kind }));
    const pieces = { id: "pieces", kind: "pieces" };
    expect(upgrade([layer, { ...layer, id: "own", kind: "construction" }])).toEqual([
      pieces,
      { id: "own", kind: "construction" },
    ]);
    expect(
      upgrade([layer, { ...layer, id: "construction" }, { ...layer, id: "construction-2" }]).at(-1),
    ).toEqual({ id: "construction-3", kind: "construction" });
  });

  it.each([
    ["none", undefined],
    ["a text", "x"],
    ["an empty list", []],
    ["empty items", [null, 1]],
  ])("leaves broken layers of version 1 (%s) to the schema", (_name, layers) => {
    expect(refusal({ ...stored(1), layers }).code).toBe("DOCUMENT_INVALID");
  });

  it("refuses a newer document and leaves it as it is", () => {
    const newer = deepFreeze({ ...squareDocument, schemaVersion: 3, future: { a: 1 } });
    expect(refusal(newer).code).toBe("DOCUMENT_TOO_NEW");
    expect(newer).toEqual({ ...squareDocument, schemaVersion: 3, future: { a: 1 } });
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
    const old = deepFreeze({ ...rest, schemaVersion: 0, heading: title });
    const steps: number[] = [];
    const opened = openPatternDocument(old, {
      0: ({ heading, ...doc }) => {
        steps.push(0);
        return { ...doc, name: heading };
      },
      1: ({ name, ...doc }) => {
        steps.push(1);
        return { ...doc, title: name };
      },
    });
    expect(steps).toEqual([0, 1]);
    expect(opened).toEqual(squareDocument);
  });
});
