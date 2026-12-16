/** Contract for POST /api/public/workshops/{slug}/requests (SRS FR-WS-18): a client without an account sends a request with up to 3 photos. */
import { z } from "zod";
import { measurementsSchema } from "./measurements";
import { phoneInputSchema } from "./phone";

/** Most photos one request holds. */
export const MAX_REQUEST_PHOTOS = 3;
/** Longest client name, piece description and note accepted. */
export const MAX_REQUEST_NAME = 80;
export const MAX_REQUEST_PIECE = 120;
export const MAX_REQUEST_NOTE = 500;
/** Requests one workshop accepts per rolling 24 hours (counted in the database). */
export const MAX_REQUESTS_PER_DAY = 20;
/** Days an unaccepted request is kept before the cleanup job deletes it with its photos. */
export const REQUEST_RETENTION_DAYS = 30;
/** Longest honeypot text read before the request is dropped. */
const MAX_HONEYPOT = 200;
/** Largest photo a public request accepts, 2 MB: the browser already scales to 1600 px, and the public path must not fill free storage. */
export const MAX_REQUEST_PHOTO_BYTES = 2_097_152;

/** One measurement in millimetres, within the same plausible bounds as the pattern measurements. */
const lengthMm = measurementsSchema.shape.bust;

/** The few measurements a client may give (all optional, millimetres). */
export const requestMeasurementsSchema = z
  .object({
    bust: lengthMm.optional(),
    waist: lengthMm.optional(),
    hip: lengthMm.optional(),
    length: lengthMm.optional(),
  })
  .strict();

/** Type and size of one photo the browser is about to upload; checked by the use case so each failure has its own code. */
export const requestPhotoInputSchema = z
  .object({
    contentType: z.string().min(1).max(100).meta({ example: "image/jpeg" }),
    sizeBytes: z.number().int().positive().meta({ example: 420_000 }),
  })
  .strict();

/** Body of the public request. Strict: an unknown field is refused. */
export const createIncomingRequestInputSchema = z
  .object({
    name: z.string().trim().min(1).max(MAX_REQUEST_NAME).meta({ example: "منى" }),
    phone: phoneInputSchema,
    piece: z.string().trim().min(1).max(MAX_REQUEST_PIECE).meta({ example: "عباية سوداء بتطريز" }),
    note: z.string().trim().max(MAX_REQUEST_NOTE).optional(),
    neededBy: z.iso.date().optional().meta({ example: "2027-01-15" }),
    measurements: requestMeasurementsSchema.optional(),
    photos: z.array(requestPhotoInputSchema).max(MAX_REQUEST_PHOTOS).default([]),
    website: z
      .string()
      .max(MAX_HONEYPOT)
      .optional()
      .meta({ description: "Honeypot: a person never fills it; a request that does is dropped silently" }),
  })
  .strict();

/** Parsed public request body. */
export type CreateIncomingRequestInput = z.infer<typeof createIncomingRequestInputSchema>;

/** Response of the public request: only what the browser needs to upload the photos. Strict: nothing about the stored request is readable back. */
export const createIncomingRequestResponseSchema = z
  .object({
    ok: z.literal(true),
    uploadUrls: z
      .array(
        z
          .object({
            index: z
              .number()
              .int()
              .min(0)
              .max(MAX_REQUEST_PHOTOS - 1),
            signedUrl: z
              .string()
              .meta({ description: "Short-lived URL that accepts the photo without a sign-in" }),
          })
          .strict(),
      )
      .max(MAX_REQUEST_PHOTOS),
  })
  .strict();

/** Parsed public request response. */
export type CreateIncomingRequestResponse = z.infer<typeof createIncomingRequestResponseSchema>;
