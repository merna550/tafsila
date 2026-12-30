/**
 * Contract of /api/pattern-documents (SRS FR-EDIT-04, ADR-549): stored pattern documents, their autosave and versions.
 * A document travels as a loose object and `openPatternDocument` checks it, so a page of an older release can still save
 * and a newer document is refused with a clear code instead of a list of unknown fields.
 */
import { z } from "zod";
import { MAX_TITLE_LENGTH, titleSchema } from "./designs";
import { patternCategorySchema } from "./design-spec";
import { pageOf, pageQuerySchema } from "./pagination";
import { documentOriginSchema } from "./pattern-document";

/** Example ids and time shared by the examples. */
const EXAMPLE_DOCUMENT_ID = "00000000-0000-4000-8000-0000000000e1";
const EXAMPLE_VERSION_ID = "00000000-0000-4000-8000-0000000000e2";
const EXAMPLE_PATTERN_VERSION_ID = "00000000-0000-4000-8000-0000000000f2";
const EXAMPLE_TIME = "2026-12-29T10:00:00.000Z";

/** Any document of any format version; `openPatternDocument` turns it into a `PatternDocument`. */
export const storedPatternDocumentSchema = z
  .looseObject({ format: z.literal("tafsila.pattern-document"), schemaVersion: z.number().int().min(1) })
  .meta({
    example: {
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
      pieces: [],
      lines: [],
      guides: [],
    },
    description: "A pattern document (docs/engine/pattern-document.md)",
  });

/** Any document of any format version. */
export type StoredPatternDocument = z.infer<typeof storedPatternDocumentSchema>;

/** Counts the saves that changed the document; a save names the one it was based on. */
const revisionSchema = z.number().int().min(1).meta({ example: 1 });

/** What a document was made from. */
const originKindSchema = z.enum(documentOriginSchema.options.map((o) => o.shape.kind.value));

/** A saved document without its content, as the list shows it. */
export const patternDocumentListItemSchema = z.object({
  id: z.uuid().meta({ example: EXAMPLE_DOCUMENT_ID }),
  title: titleSchema,
  category: patternCategorySchema.nullable().meta({ example: "dress" }),
  originKind: originKindSchema.meta({ example: "engine" }),
  pieceCount: z.number().int().min(0).meta({ example: 1, description: "Number of pieces in the drawing" }),
  sourceVersionId: z.uuid().nullable().meta({
    example: EXAMPLE_PATTERN_VERSION_ID,
    description: "The pattern version it was made from; null for a drawing, or when the design was deleted",
  }),
  revision: revisionSchema,
  lastVersionNo: z.number().int().min(1).meta({ example: 1 }),
  createdAt: z.iso.datetime().meta({ example: EXAMPLE_TIME }),
  updatedAt: z.iso.datetime().meta({ example: EXAMPLE_TIME }),
});

/** A saved document without its content. */
export type PatternDocumentListItem = z.infer<typeof patternDocumentListItemSchema>;

/** A saved document with its working copy. */
export const patternDocumentDetailSchema = patternDocumentListItemSchema.extend({
  document: storedPatternDocumentSchema,
});

/** A saved document with its working copy. */
export type PatternDocumentDetail = z.infer<typeof patternDocumentDetailSchema>;

/** Body of POST /api/pattern-documents: from a saved pattern version, or from a drawing (perhaps a copy of another). */
export const createPatternDocumentInputSchema = z.union([
  z.strictObject({ versionId: z.uuid().meta({ example: EXAMPLE_PATTERN_VERSION_ID }) }),
  z.strictObject({
    document: storedPatternDocumentSchema,
    copyOf: z.uuid().optional().meta({
      example: EXAMPLE_DOCUMENT_ID,
      description: "The document this is a copy of; needed to keep the origin of an engine pattern",
    }),
  }),
]);

/** Parsed create body. */
export type CreatePatternDocumentInput = z.infer<typeof createPatternDocumentInputSchema>;

/** Query of GET /api/pattern-documents. */
export const listPatternDocumentsQuerySchema = pageQuerySchema.extend({
  q: z
    .string()
    .trim()
    .max(MAX_TITLE_LENGTH)
    .optional()
    .meta({ example: "Square", description: "Title search" }),
  sourceVersionId: z.uuid().optional().meta({
    example: EXAMPLE_PATTERN_VERSION_ID,
    description: "Only documents made from this pattern version",
  }),
  originKind: originKindSchema
    .optional()
    .meta({ example: "import", description: "Only documents of this origin, such as imported files" }),
});

/** Parsed list query. */
export type ListPatternDocumentsQuery = z.infer<typeof listPatternDocumentsQuerySchema>;

/** Response of GET /api/pattern-documents. */
export const patternDocumentPageSchema = pageOf(patternDocumentListItemSchema);

/** Body of the calls that act on the stored state: the revision the page last saw. */
export const documentRevisionInputSchema = z.object({ baseRevision: revisionSchema });

/** Parsed revision body. */
export type DocumentRevisionInput = z.infer<typeof documentRevisionInputSchema>;

/** Body of PUT /api/pattern-documents/{id}. */
export const savePatternDocumentInputSchema = documentRevisionInputSchema.extend({
  document: storedPatternDocumentSchema,
});

/** Parsed save body. */
export type SavePatternDocumentInput = z.infer<typeof savePatternDocumentInputSchema>;

/** Response of PUT /api/pattern-documents/{id}: where the stored document is now. */
export const savePatternDocumentResultSchema = patternDocumentListItemSchema.pick({
  revision: true,
  lastVersionNo: true,
  updatedAt: true,
});

/** Parsed save result. */
export type SavePatternDocumentResult = z.infer<typeof savePatternDocumentResultSchema>;

/** Why a version exists: the first state, kept by the system, or kept by the user. */
export const documentVersionKindSchema = z.enum(["start", "auto", "manual"]);

/** Why a version exists. */
export type DocumentVersionKind = z.infer<typeof documentVersionKindSchema>;

/** A version without its content. */
export const patternDocumentVersionSchema = z.object({
  id: z.uuid().meta({ example: EXAMPLE_VERSION_ID }),
  versionNo: z.number().int().min(1).meta({ example: 1 }),
  kind: documentVersionKindSchema.meta({ example: "start" }),
  createdAt: z.iso.datetime().meta({ example: EXAMPLE_TIME }),
});

/** A version without its content. */
export type PatternDocumentVersion = z.infer<typeof patternDocumentVersionSchema>;

/** Response of GET /api/pattern-documents/{id}/versions: all of them, newest first (their number is limited). */
export const patternDocumentVersionListSchema = z.object({ items: z.array(patternDocumentVersionSchema) });

/** Response of GET /api/pattern-documents/{id}/versions/{versionId}. */
export const patternDocumentVersionDetailSchema = patternDocumentVersionSchema.extend({
  document: storedPatternDocumentSchema,
});

/** A version with its document. */
export type PatternDocumentVersionDetail = z.infer<typeof patternDocumentVersionDetailSchema>;
