/** Contract of the workshop's view of a client approval and of a change request after approval (SRS FR-WS-20, ADR-452). */
import { z } from "zod";
import { APPROVAL_STATUSES, approvalSnapshotSchema } from "./order-approval";

/** Longest reason a change request carries. */
export const MAX_CHANGE_REASON = 300;
/** Largest price accepted, in piastres (the same typo guard as an order). */
const MAX_PIASTRES = 1_000_000_000;
/** Longest fabric or lining note (the same as an order). */
const MAX_NOTE = 200;

/** The order fields that cannot change after the client approved without a new approval (the stock links too, issue #528). */
export const APPROVED_LOCKED_FIELDS = [
  "pricePiastres",
  "dueDate",
  "fabricNote",
  "fabricItemId",
  "liningNote",
  "liningItemId",
  "patternVersionId",
] as const;

/** One field that needs a change request. */
export type ApprovedLockedField = (typeof APPROVED_LOCKED_FIELDS)[number];

/** The changes of one change request: at least one of price, due date, fabric, lining or linked version. */
export const changeRequestChangesSchema = z
  .object({
    pricePiastres: z.number().int().min(0).max(MAX_PIASTRES).optional().meta({ example: 280000 }),
    dueDate: z.iso.date().optional().meta({ example: "2027-01-05" }),
    fabricNote: z.string().trim().min(1).max(MAX_NOTE).optional().meta({ example: "ساتان أبيض" }),
    fabricItemId: z.uuid().optional().meta({ description: "Stock item the new fabric text was picked from" }),
    liningNote: z.string().trim().min(1).max(MAX_NOTE).optional().meta({ example: "بطانة قطن" }),
    liningItemId: z.uuid().optional().meta({ description: "Stock item the new lining text was picked from" }),
    patternVersionId: z.uuid().optional().meta({ example: "00000000-0000-4000-8000-0000000000e1" }),
  })
  .strict()
  .refine(
    (value) => {
      const { pricePiastres, dueDate, fabricNote, liningNote, patternVersionId } = value;
      return [pricePiastres, dueDate, fabricNote, liningNote, patternVersionId].some(
        (entry) => typeof entry === "number" || typeof entry === "string",
      );
    },
    {
      message: "Send at least one change",
    },
  )
  .refine((value) => !value.fabricItemId || value.fabricNote, {
    message: "A fabric item needs its fabric note",
    path: ["fabricItemId"],
  })
  .refine((value) => !value.liningItemId || value.liningNote, {
    message: "A lining item needs its lining note",
    path: ["liningItemId"],
  });

/** Parsed changes. */
export type ChangeRequestChanges = z.infer<typeof changeRequestChangesSchema>;

/** Body of POST /api/orders/{id}/change-requests. Strict. */
export const changeRequestInputSchema = z
  .object({
    reason: z.string().trim().min(1).max(MAX_CHANGE_REASON).meta({ example: "العميلة طلبت قماش تاني" }),
    changes: changeRequestChangesSchema,
  })
  .strict();

/** Parsed change-request body. */
export type ChangeRequestInput = z.infer<typeof changeRequestInputSchema>;

/** The workshop's read of the live approval link. It never holds the token or its hash. */
export const orderApprovalStateSchema = z
  .object({
    status: z.enum(APPROVAL_STATUSES),
    createdAt: z.iso.datetime({ offset: true }),
    expiresAt: z.iso.datetime({ offset: true }),
    openedAt: z.iso.datetime({ offset: true }).nullable(),
    notedAt: z.iso.datetime({ offset: true }).nullable(),
    approvedAt: z.iso.datetime({ offset: true }).nullable(),
    note: z
      .string()
      .nullable()
      .meta({ description: "The client's last note; the events never hold its text" }),
    snapshot: approvalSnapshotSchema,
    drift: z.array(z.enum(["pricePiastres", "dueDate", "fabricNote", "liningNote"])).meta({
      description: "Fields whose current value on the order differs from what the client was shown",
    }),
  })
  .strict();

/** Parsed approval state. */
export type OrderApprovalState = z.infer<typeof orderApprovalStateSchema>;
