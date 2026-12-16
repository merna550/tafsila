/** Contract for /api/orders/{id}/photos (SRS FR-WS-17): a few private photos per order, uploaded straight to storage with signed URLs. */
import { z } from "zod";

/** Most photos one order holds. */
export const MAX_ORDER_PHOTOS = 6;

/** Longest side, in pixels, the browser scales a photo to before uploading it (free storage, ADR-410). */
export const ORDER_PHOTO_MAX_SIDE = 1600;

/** Example object path shared by the schemas below. */
const PATH_EXAMPLE = "00000000-0000-4000-8000-00000000000a/00000000-0000-4000-8000-0000000000e1/1.jpg";

/** Body of POST /orders/{id}/photos: the one photo the client is about to upload. Type and size are checked by the use case so each failure has its own code. */
export const orderPhotoUploadInputSchema = z.object({
  contentType: z.string().min(1).max(100).meta({ example: "image/jpeg" }),
  sizeBytes: z.number().int().positive().meta({ example: 420_000 }),
});

/** Parsed upload request. */
export type OrderPhotoUploadInput = z.infer<typeof orderPhotoUploadInputSchema>;

/** One signed upload target: PUT the file to `signedUrl` (or use `token` with the Storage client). */
export const orderPhotoUploadSchema = z.object({
  index: z
    .number()
    .int()
    .min(0)
    .max(MAX_ORDER_PHOTOS - 1)
    .meta({ description: "Position of the photo in the order's list" }),
  path: z.string().meta({ example: PATH_EXAMPLE }),
  signedUrl: z.string().meta({ description: "Short-lived URL that accepts the file without a sign-in" }),
  token: z.string().meta({ description: "Upload token contained in the signed URL" }),
});

/** Parsed upload target. */
export type OrderPhotoUpload = z.infer<typeof orderPhotoUploadSchema>;

/** One stored photo with a short-lived read URL (5 minutes). */
export const orderPhotoSchema = z.object({
  index: z
    .number()
    .int()
    .min(0)
    .max(MAX_ORDER_PHOTOS - 1),
  path: z.string().meta({ example: PATH_EXAMPLE }),
  url: z.string().meta({ description: "Signed read URL, valid for 5 minutes" }),
});

/** Parsed order photo. */
export type OrderPhoto = z.infer<typeof orderPhotoSchema>;

/** Response of GET /orders/{id}/photos: the photos whose object exists, in order. */
export const orderPhotosResponseSchema = z.object({ photos: z.array(orderPhotoSchema) });

/** Parsed photo list. */
export type OrderPhotosResponse = z.infer<typeof orderPhotosResponseSchema>;

/** Path parameter naming one photo by its position in the order's list (0-based). */
export const orderPhotoParamsSchema = z.object({
  n: z.coerce
    .number()
    .int()
    .min(0)
    .max(MAX_ORDER_PHOTOS - 1)
    .meta({ example: 0 }),
});
