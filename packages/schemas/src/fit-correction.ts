/**
 * Contract for the fitting (SRS FR-WS-21, FR-WS-22, ADR-445): measurement deltas recorded at the fitting, applied to the
 * pattern as a new measurement set and a new version. A correction changes a measurement, never a point (ADR-002).
 */
import { z } from "zod";
import { MEASUREMENT_FIELDS } from "./measurements";
import { measurementSetSchema } from "./measurement-sets";
import { orderPhotoUploadInputSchema } from "./order-photos";
import { patternVersionSchema } from "./designs";
import { validationReportSchema } from "./pattern";

/** Largest correction either way, in millimetres (20 cm). */
export const MAX_FIT_DELTA_MM = 200;

/** One step of the screen's - / + buttons, in millimetres (0.5 cm). */
export const FIT_STEP_MM = 5;

/** How many orders in a row show the same correction before the app suggests updating the stored measurement. */
export const FIT_HINT_ORDERS = 3;

/** Longest note on one correction. */
export const MAX_FIT_NOTE_LENGTH = 200;

/** The measurements a correction may name: every key of the measurements contract. */
export const fitMeasurementKeySchema = z.enum(MEASUREMENT_FIELDS as [string, ...string[]]).meta({
  example: "waist",
});

/** One correction as the client sends it: a measurement, a signed change and an optional note. */
export const fitCorrectionInputSchema = z.object({
  measurementKey: fitMeasurementKeySchema,
  deltaMm: z
    .number()
    .int()
    .min(-MAX_FIT_DELTA_MM)
    .max(MAX_FIT_DELTA_MM)
    .refine((value) => value !== 0, { message: "A correction of zero changes nothing" })
    .meta({ example: -20, description: "Millimetres; negative makes the measurement smaller" }),
  note: z
    .string()
    .trim()
    .min(1)
    .max(MAX_FIT_NOTE_LENGTH)
    .nullable()
    .optional()
    .meta({ example: "tight at the side" }),
});

/** Parsed correction input. */
export type FitCorrectionInput = z.infer<typeof fitCorrectionInputSchema>;

/** Body of PUT /orders/{id}/fit-corrections: the full list of pending corrections (one per measurement). */
export const replaceFitCorrectionsInputSchema = z
  .object({ corrections: z.array(fitCorrectionInputSchema).max(MEASUREMENT_FIELDS.length) })
  .refine(
    ({ corrections }) => new Set(corrections.map((c) => c.measurementKey)).size === corrections.length,
    { message: "Each measurement can be corrected once" },
  );

/** Parsed replace body. */
export type ReplaceFitCorrectionsInput = z.infer<typeof replaceFitCorrectionsInputSchema>;

/** One stored correction. `appliedVersionNo` is null while it is only noted. */
export const fitCorrectionSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000f5" }),
  position: z
    .number()
    .int()
    .min(1)
    .max(MEASUREMENT_FIELDS.length)
    .meta({ description: "Mark number on the mannequin" }),
  measurementKey: fitMeasurementKeySchema,
  deltaMm: fitCorrectionInputSchema.shape.deltaMm,
  note: z.string().nullable(),
  appliedVersionNo: z.number().int().positive().nullable().meta({ example: null }),
  createdAt: z.iso.datetime().meta({ example: "2026-12-17T10:00:00.000Z" }),
});

/** Parsed stored correction. */
export type FitCorrection = z.infer<typeof fitCorrectionSchema>;

/** A pattern piece whose outline differs between two versions. */
export const changedPieceSchema = z.object({
  id: z.string().meta({ example: "front-bodice" }),
  name: z.object({ ar: z.string(), en: z.string() }),
});

/** Parsed changed piece. */
export type ChangedPiece = z.infer<typeof changedPieceSchema>;

/** What applying the pending corrections would do: the next version number and the pieces that would change. */
export const fitPreviewSchema = z.object({
  nextVersionNo: z.number().int().positive().meta({ example: 4 }),
  changedPieces: z.array(changedPieceSchema),
  status: z
    .enum(["pass", "warn", "invalid"])
    .meta({ description: "`invalid`: the engine would refuse the result, so nothing could be applied" }),
});

/** Parsed preview. */
export type FitPreview = z.infer<typeof fitPreviewSchema>;

/** The pattern an order is linked to, when there is one. */
export const fitPatternSchema = z.object({
  designId: z.uuid(),
  versionId: z.uuid(),
  versionNo: z.number().int().positive(),
  measurementsMm: z
    .record(z.string(), z.number())
    .meta({ description: "The measurements of that version, in mm, before any correction" }),
});

/** Response of GET and PUT /orders/{id}/fit-corrections. */
export const fitCorrectionsResponseSchema = z.object({
  corrections: z.array(fitCorrectionSchema),
  pattern: fitPatternSchema
    .nullable()
    .meta({ description: "Null when the order has no linked pattern: corrections can only be noted" }),
  preview: fitPreviewSchema
    .nullable()
    .meta({ description: "Null without a linked pattern or pending corrections" }),
});

/** Parsed corrections response. */
export type FitCorrectionsResponse = z.infer<typeof fitCorrectionsResponseSchema>;

/** Body of POST /orders/{id}/fit-corrections/apply. */
export const applyFitCorrectionsInputSchema = z.object({
  updateClient: z
    .boolean()
    .meta({
      description:
        "True: the new measurement set becomes the client's newest; false: it stays with the order only",
    }),
});

/** Parsed apply body. */
export type ApplyFitCorrectionsInput = z.infer<typeof applyFitCorrectionsInputSchema>;

/** Response of POST /orders/{id}/fit-corrections/apply. */
export const applyFitCorrectionsResultSchema = z.object({
  measurementSet: measurementSetSchema,
  version: patternVersionSchema,
  report: validationReportSchema,
  changedPieces: z.array(changedPieceSchema),
});

/** Parsed apply result. */
export type ApplyFitCorrectionsResult = z.infer<typeof applyFitCorrectionsResultSchema>;

/** One measurement the client's last orders all corrected the same way. */
export const correctionHintSchema = z.object({
  measurementKey: fitMeasurementKeySchema,
  direction: z.enum(["smaller", "larger"]),
  deltasMm: z.array(z.number().int()).length(FIT_HINT_ORDERS).meta({ description: "Newest order first" }),
  currentMm: z
    .number()
    .nullable()
    .meta({ description: "The client's newest stored value, null when she has no set" }),
  suggestedMm: z
    .number()
    .nullable()
    .meta({ description: "Stored value plus the average correction, to the nearest 5 mm" }),
});

/** Parsed hint. */
export type CorrectionHint = z.infer<typeof correctionHintSchema>;

/** Response of GET /clients/{id}/correction-hints. */
export const correctionHintsResponseSchema = z.object({ hints: z.array(correctionHintSchema) });

/** Parsed hints response. */
export type CorrectionHintsResponse = z.infer<typeof correctionHintsResponseSchema>;

/** Path parameters of POST /clients/{id}/correction-hints/{key}/accept. */
export const acceptHintParamsSchema = z.object({ key: fitMeasurementKeySchema });

/** Which fitting photo: the front or the back. */
export const fitPhotoSlotSchema = z.enum(["front", "back"]);

/** Parsed fitting photo slot. */
export type FitPhotoSlot = z.infer<typeof fitPhotoSlotSchema>;

/** Body of POST /orders/{id}/fit-photos: which slot and the file about to be uploaded. */
export const fitPhotoUploadInputSchema = orderPhotoUploadInputSchema.extend({ slot: fitPhotoSlotSchema });

/** Parsed fitting photo upload request. */
export type FitPhotoUploadInput = z.infer<typeof fitPhotoUploadInputSchema>;

/** A signed upload target for one fitting photo. */
export const fitPhotoUploadSchema = z.object({
  slot: fitPhotoSlotSchema,
  path: z.string(),
  signedUrl: z.string(),
  token: z.string(),
});

/** Parsed fitting photo upload target. */
export type FitPhotoUpload = z.infer<typeof fitPhotoUploadSchema>;

/** One stored fitting photo with a 5 minute read URL. */
export const fitPhotoSchema = z.object({ slot: fitPhotoSlotSchema, path: z.string(), url: z.string() });

/** Response of GET /orders/{id}/fit-photos. */
export const fitPhotosResponseSchema = z.object({ photos: z.array(fitPhotoSchema) });

/** Parsed fitting photos. */
export type FitPhotosResponse = z.infer<typeof fitPhotosResponseSchema>;

/** Path parameter naming one fitting photo. */
export const fitPhotoParamsSchema = z.object({ slot: fitPhotoSlotSchema });
