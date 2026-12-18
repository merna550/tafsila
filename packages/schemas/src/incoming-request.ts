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

// ------------------------------------------------------------ owner side (SRS FR-WS-19, issue #450)

/** Largest price or deposit, in piastres (the same bound as an order). */
const MAX_PIASTRES = 1_000_000_000;

/** Most requests one list page returns (the daily cap is 20 per workshop, so one page holds a day). */
export const MAX_REQUEST_PAGE = 20;

/** A request photo the owner may look at: its position and a short-lived read URL. Never a storage path. */
export const requestPhotoViewSchema = z
  .object({
    index: z
      .number()
      .int()
      .min(0)
      .max(MAX_REQUEST_PHOTOS - 1),
    signedUrl: z.string().meta({ description: "Read URL valid for 5 minutes; show it in an image tag only" }),
  })
  .strict();

/** One request as the owner reads it. */
export const incomingRequestSchema = z
  .object({
    id: z.uuid(),
    name: z.string().max(MAX_REQUEST_NAME),
    phone: z.string().meta({ example: "+201001234567", description: "E.164" }),
    piece: z.string().max(MAX_REQUEST_PIECE),
    note: z.string().max(MAX_REQUEST_NOTE).nullable(),
    neededBy: z.iso.date().nullable(),
    measurements: z.record(z.string(), z.number()).nullable().meta({ description: "Millimetres" }),
    status: z.enum(["new", "accepted", "declined"]),
    createdAt: z.iso.datetime(),
    photos: z.array(requestPhotoViewSchema).max(MAX_REQUEST_PHOTOS),
  })
  .strict();

/** Parsed request for the owner. */
export type IncomingRequest = z.infer<typeof incomingRequestSchema>;

/** Query of GET /api/requests. */
export const listRequestsQuerySchema = z
  .object({
    status: z.enum(["new", "all"]).default("new"),
    limit: z.coerce.number().int().min(1).max(MAX_REQUEST_PAGE).default(MAX_REQUEST_PAGE),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict();

/** Parsed list query. */
export type ListRequestsQuery = z.infer<typeof listRequestsQuerySchema>;

/** Response of GET /api/requests: one page, newest first, and the count of new requests (the badge). */
export const listRequestsResponseSchema = z
  .object({
    items: z.array(incomingRequestSchema),
    total: z.number().int().min(0),
    newCount: z.number().int().min(0).meta({ description: "New requests that have not expired" }),
  })
  .strict();

/** Parsed list response. */
export type ListRequestsResponse = z.infer<typeof listRequestsResponseSchema>;

/** Body of POST /api/requests/{id}/accept. The owner is the caller, never the body. */
export const acceptRequestInputSchema = z
  .object({
    pricePiastres: z.number().int().min(0).max(MAX_PIASTRES).meta({ example: 150_000 }),
    depositPaidPiastres: z.number().int().min(0).max(MAX_PIASTRES).optional().meta({ example: 50_000 }),
    dueDate: z.iso.date().optional().meta({ example: "2027-01-15" }),
  })
  .strict()
  .refine((value) => (value.depositPaidPiastres ?? 0) <= value.pricePiastres, {
    message: "The deposit is above the price",
    path: ["depositPaidPiastres"],
  });

/** Parsed accept body. */
export type AcceptRequestInput = z.infer<typeof acceptRequestInputSchema>;

/** Response of the accept: the new order and whether the photos came with it. */
export const acceptRequestResponseSchema = z
  .object({
    orderId: z.uuid(),
    clientId: z.uuid(),
    clientCreated: z.boolean().meta({ description: "False when a client with this phone already existed" }),
    photosCopied: z
      .boolean()
      .meta({ description: "False when the order was created but a photo could not be copied" }),
  })
  .strict();

/** Parsed accept response. */
export type AcceptRequestResponse = z.infer<typeof acceptRequestResponseSchema>;
