import { describe, expect, it } from "vitest";
import { squareDocument } from "../../test-fixtures/src/pattern-document";
import {
  createPatternDocumentInputSchema,
  listPatternDocumentsQuerySchema,
  patternDocumentListItemSchema,
  savePatternDocumentInputSchema,
} from "./pattern-document-api";

const id = "00000000-0000-4000-8000-0000000000e1";

describe("pattern document API contract", () => {
  it("accepts exactly one way to create a document", () => {
    const ok = (body: unknown) => createPatternDocumentInputSchema.safeParse(body).success;
    expect(ok({ versionId: id })).toBe(true);
    expect(ok({ document: squareDocument })).toBe(true);
    expect(ok({ document: squareDocument, copyOf: id })).toBe(true);
    expect(ok({ versionId: id, document: squareDocument })).toBe(false);
    expect(ok({ copyOf: id })).toBe(false);
    expect(ok({})).toBe(false);
  });

  it("lets documents of other format versions through untouched, for the service to judge", () => {
    const newer = { ...squareDocument, schemaVersion: 3, added: { a: 1 } };
    expect(savePatternDocumentInputSchema.parse({ document: newer, baseRevision: 3 }).document).toEqual(
      newer,
    );
  });

  it("refuses another format, a revision below 1 and a search text above the title limit", () => {
    const save = (body: unknown) => savePatternDocumentInputSchema.safeParse(body).success;
    expect(save({ document: { ...squareDocument, format: "x" }, baseRevision: 1 })).toBe(false);
    expect(save({ document: squareDocument, baseRevision: 0 })).toBe(false);
    expect(listPatternDocumentsQuerySchema.safeParse({ q: "x".repeat(120) }).success).toBe(true);
    expect(listPatternDocumentsQuerySchema.safeParse({ q: "x".repeat(121) }).success).toBe(false);
  });

  it("knows every origin of the format", () => {
    expect(patternDocumentListItemSchema.shape.originKind.options).toEqual([
      "blank",
      "engine",
      "import",
      "photo",
    ]);
  });
});
