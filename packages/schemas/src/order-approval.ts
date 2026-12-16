/** Contract of the client's approval of an order (SRS FR-WS-20): the workshop makes a link, the client opens it without an account, approves or leaves a note. */
import { z } from "zod";

/** Days a link works after it was made (the database judges it with the clock value the API passes). */
export const APPROVAL_LIFETIME_DAYS = 30;
/** Longest note a client may leave. */
export const MAX_APPROVAL_NOTE = 500;
/** Longest token text read before the link is looked up (a real token is 22 characters). */
export const MAX_APPROVAL_TOKEN_INPUT = 64;
/** Characters of a token: 128 random bits in base64url. */
export const APPROVAL_TOKEN_LENGTH = 22;

/** How far an approval link has got. `superseded` is only internal: a replaced link looks like any wrong link. */
export const APPROVAL_STATUSES = ["sent", "opened", "noted", "approved"] as const;

/**
 * Whether a text has the shape of an approval token (checked before it reaches the database).
 *
 * @param token - Text from the URL.
 * @returns True for 22 base64url characters.
 * @example
 * isValidApprovalToken("abcdefghijklmnopqrstuv"); // true
 */
export function isValidApprovalToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{22}$/.test(token);
}

/** The spec rows the client agrees to, frozen when the link is made. */
export const approvalSnapshotSchema = z
  .object({
    title: z.string().meta({ example: "فستان سهرة" }),
    garmentType: z.string().nullable().meta({ example: "فستان" }),
    fabricNote: z.string().nullable().meta({ example: "ساتان أسود" }),
    liningNote: z.string().nullable().meta({ example: "بطانة حرير" }),
    measurementsOn: z.iso.date().nullable().meta({ description: "Day the measurements used were taken" }),
    pricePiastres: z.number().int().min(0).meta({ example: 250000 }),
    depositPiastres: z.number().int().min(0).meta({ example: 100000 }),
    dueDate: z.iso.date().nullable().meta({ example: "2026-12-30" }),
  })
  .strict();

/** Parsed snapshot. */
export type ApprovalSnapshot = z.infer<typeof approvalSnapshotSchema>;

/** The snapshot as the database stores it: the same rows plus the path of the first order photo (never sent to the client). */
export const storedApprovalSnapshotSchema = approvalSnapshotSchema.extend({
  photoPath: z.string().nullable(),
});

/** Parsed stored snapshot. */
export type StoredApprovalSnapshot = z.infer<typeof storedApprovalSnapshotSchema>;

/** What the client's page reads: only the snapshot, the workshop's name and a 5 minute photo URL. Strict: nothing else can leak. */
export const publicApprovalSchema = z
  .object({
    workshopName: z.string().meta({ example: "ورشة سلمى" }),
    status: z.enum(APPROVAL_STATUSES),
    snapshot: approvalSnapshotSchema,
    photoUrl: z
      .string()
      .nullable()
      .meta({ description: "Short-lived read URL of the first order photo, or null" }),
  })
  .strict();

/** Parsed public approval. */
export type PublicApproval = z.infer<typeof publicApprovalSchema>;

/** Body of the client's note. Strict. */
export const approvalNoteInputSchema = z
  .object({ text: z.string().trim().min(1).max(MAX_APPROVAL_NOTE).meta({ example: "الطول أقصر شوية" }) })
  .strict();

/** Parsed note body. */
export type ApprovalNoteInput = z.infer<typeof approvalNoteInputSchema>;

/** Answer of approve and note: the new status of the link. */
export const approvalStatusResponseSchema = z.object({ status: z.enum(APPROVAL_STATUSES) }).strict();

/** Parsed status answer. */
export type ApprovalStatusResponse = z.infer<typeof approvalStatusResponseSchema>;

/** What the workshop gets after making a link. The token is inside the URL and is not stored anywhere readable. */
export const orderApprovalLinkSchema = z
  .object({
    url: z.url().meta({ example: "https://tafsila.app/a/AbCdEfGhIjKlMnOpQrStUv" }),
    expiresAt: z.iso.datetime({ offset: true }).meta({ example: "2027-01-15T10:00:00.000Z" }),
    status: z.enum(APPROVAL_STATUSES),
  })
  .strict();

/** Parsed link answer. */
export type OrderApprovalLink = z.infer<typeof orderApprovalLinkSchema>;
