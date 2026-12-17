/** Portfolio contract for /api/workshop/portfolio (SRS FR-WS-17): up to 24 chosen photos, each with a caption and the owner's confirmation. */
import { z } from "zod";
import { MAX_ORDER_PHOTOS, orderPhotoUploadInputSchema, orderPhotoUploadSchema } from "./order-photos";

/** Most photos a portfolio holds. */
export const MAX_PORTFOLIO_ITEMS = 24;

/** Longest object path of a portfolio photo. */
const MAX_PORTFOLIO_PATH = 200;

/** Longest caption of a portfolio photo. */
export const MAX_PORTFOLIO_CAPTION = 120;

/** A caption: short text about the piece, never about the client. */
const caption = z
  .string()
  .trim()
  .max(MAX_PORTFOLIO_CAPTION)
  .meta({ example: "Evening dress, hand-finished hem" });

/** One portfolio photo as its owner sees it: the signed read URL (5 minutes), the caption and the order it came from, if any. */
export const portfolioItemSchema = z.object({
  id: z.uuid(),
  orderId: z
    .uuid()
    .nullable()
    .meta({ description: "The delivered order the photo came from; null for an upload" }),
  caption,
  position: z.number().int().min(0),
  url: z.string().meta({ description: "Signed read URL, valid for 5 minutes" }),
});

/** Parsed portfolio item. */
export type PortfolioItem = z.infer<typeof portfolioItemSchema>;

/** Response of GET /workshop/portfolio: the items in order. */
export const portfolioResponseSchema = z.object({ items: z.array(portfolioItemSchema) });

/** Parsed portfolio list. */
export type PortfolioResponse = z.infer<typeof portfolioResponseSchema>;

/**
 * Body of POST /workshop/portfolio: a photo of a delivered order (by its position) or an uploaded one (by its path).
 * The owner must confirm that no face shows or the client agreed (ADR-439), so `confirmed` can only be true.
 */
export const addPortfolioItemInputSchema = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("order"),
    orderId: z.uuid(),
    photoIndex: z
      .number()
      .int()
      .min(0)
      .max(MAX_ORDER_PHOTOS - 1),
    caption: caption.default(""),
    confirmed: z.literal(true),
  }),
  z.object({
    source: z.literal("upload"),
    path: z.string().min(1).max(MAX_PORTFOLIO_PATH),
    caption: caption.default(""),
    confirmed: z.literal(true),
  }),
]);

/** Parsed add request. */
export type AddPortfolioItemInput = z.infer<typeof addPortfolioItemInputSchema>;

/** Body of PUT /workshop/portfolio/order: every item id once, in the new order. */
export const reorderPortfolioInputSchema = z.object({
  ids: z.array(z.uuid()).max(MAX_PORTFOLIO_ITEMS),
});

/** Parsed reorder request. */
export type ReorderPortfolioInput = z.infer<typeof reorderPortfolioInputSchema>;

/** Body of POST /workshop/portfolio/upload-url: the photo the browser is about to upload. */
export const portfolioUploadInputSchema = orderPhotoUploadInputSchema;

/** Signed upload target of a portfolio photo (its `index` is always 0 and unused). */
export const portfolioUploadSchema = orderPhotoUploadSchema.omit({ index: true });

/** Parsed portfolio upload target. */
export type PortfolioUpload = z.infer<typeof portfolioUploadSchema>;

/** Path parameter naming one portfolio item. */
export const portfolioItemParamsSchema = z.object({ id: z.uuid() });

/** One delivered order's photos offered by the pick dialog (the order title, never the client). */
export const portfolioCandidateSchema = z.object({
  orderId: z.uuid(),
  title: z.string(),
  photos: z.array(z.object({ index: z.number().int().min(0), url: z.string() })),
});

/** Parsed pick candidate. */
export type PortfolioCandidate = z.infer<typeof portfolioCandidateSchema>;

/** Response of GET /workshop/portfolio/candidates. */
export const portfolioCandidatesResponseSchema = z.object({ orders: z.array(portfolioCandidateSchema) });

/** Parsed candidates response. */
export type PortfolioCandidatesResponse = z.infer<typeof portfolioCandidatesResponseSchema>;
