/** Pricing contract (SRS FR-WS-23, FR-WS-24): the cost build-up of an order, price templates, similar prices and the loss list. */
import { z } from "zod";

/** Largest amount accepted, in piastres (10 million EGP): a typo guard, matching the order price. */
const MAX_PIASTRES = 1_000_000_000;
/** Largest unit cost accepted, in piastres (100 000 EGP). */
const MAX_UNIT_PIASTRES = 10_000_000;
/** Largest quantity accepted, in thousandths of a unit (1000 units). */
const MAX_QUANTITY_MILLI = 1_000_000;
/** Most lines of a quote (six kinds, a few of each). */
const MAX_LINES = 20;
/** Longest line label and template name accepted. */
const MAX_LABEL_LENGTH = 60;
/** Largest markup on cost, in percent. */
export const MAX_MARGIN_PERCENT = 500;

/** The cost line kinds a workshop enters (the same list as the first kinds of `PRICE_LINE_KINDS` in `@tafsila/utils`). */
export const QUOTE_INPUT_LINE_KINDS = [
  "main_fabric",
  "lining",
  "accessories",
  "outsourced",
  "labour",
] as const;

/** Every cost line kind: the entered ones plus the computed overhead (the API service assigns one list to the other, so drift fails to compile). */
export const QUOTE_LINE_KINDS = [...QUOTE_INPUT_LINE_KINDS, "overhead"] as const;

/** One cost line kind. */
export const quoteLineKindSchema = z.enum(QUOTE_LINE_KINDS).meta({ example: "main_fabric" });

/** A cost line as entered: overhead is computed from the others, never entered. */
export const quoteLineInputSchema = z.object({
  kind: z.enum(QUOTE_INPUT_LINE_KINDS).meta({
    example: "main_fabric",
    description: "main_fabric, lining, accessories, outsourced or labour (overhead is computed)",
  }),
  label: z
    .string()
    .trim()
    .min(1)
    .max(MAX_LABEL_LENGTH)
    .nullable()
    .optional()
    .meta({ example: "Black crepe" }),
  quantityMilli: z.number().int().min(0).max(MAX_QUANTITY_MILLI).meta({
    example: 2500,
    description: "Thousandths of a metre, an hour or a piece (2500 = 2.5 metres)",
  }),
  unitPiastres: z.number().int().min(0).max(MAX_UNIT_PIASTRES).nullable().meta({
    example: 12000,
    description: "Piastres per whole unit; null on a labour line means the workshop's hourly rate",
  }),
});

/** Parsed line input. */
export type QuoteLineInput = z.infer<typeof quoteLineInputSchema>;

/** A cost line with its total (and the computed overhead line). */
export const quoteLineSchema = z.object({
  kind: quoteLineKindSchema,
  label: z.string().nullable(),
  quantityMilli: z.number().int().min(0),
  unitPiastres: z.number().int().min(0),
  totalPiastres: z.number().int().min(0).meta({ example: 30000 }),
});

/** Parsed priced line. */
export type QuoteLine = z.infer<typeof quoteLineSchema>;

/** The markup on cost, in whole percent. */
const marginSchema = z.number().int().min(0).max(MAX_MARGIN_PERCENT).meta({
  example: 80,
  description: "Markup on cost: price = cost x (1 + margin / 100), so 4,350 EGP at 80% is 7,830 EGP",
});

/** The price of an order built from its costs. */
export const orderQuoteSchema = z.object({
  orderId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000c2" }),
  saved: z.boolean().meta({ description: "False for a prefill the workshop has not saved yet" }),
  lines: z.array(quoteLineSchema),
  overheadPercent: z.number().int().min(0).max(100).meta({ example: 10 }),
  costPiastres: z.number().int().min(0).meta({ example: 435000 }),
  marginPercent: marginSchema,
  suggestedPiastres: z.number().int().min(0).meta({ example: 783000 }),
  roundedPiastres: z
    .number()
    .int()
    .min(0)
    .meta({ example: 785000, description: "The suggestion rounded to the nearest 50 EGP" }),
  finalPiastres: z.number().int().min(0).meta({ example: 785000 }),
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
});

/** Parsed quote. */
export type OrderQuote = z.infer<typeof orderQuoteSchema>;

/** Body of PUT /api/orders/{id}/quote: the lines, the margin and what to do with the rounding. */
export const saveOrderQuoteInputSchema = z.object({
  lines: z.array(quoteLineInputSchema).max(MAX_LINES),
  marginPercent: marginSchema,
  overheadPercent: z.number().int().min(0).max(100).optional().meta({
    example: 10,
    description: "Defaults to the workshop's overhead percent",
  }),
  rounding: z.enum(["none", "50"]).default("none").meta({
    description: "`50` takes the suggestion rounded to the nearest 50 EGP as the final price",
  }),
  finalPiastres: z.number().int().min(0).max(MAX_PIASTRES).optional().meta({
    example: 780000,
    description: "The price the workshop decides; omitted means the suggestion (rounded when rounding is 50)",
  }),
});

/** Parsed save body (the rounding default is applied). */
export type SaveOrderQuoteInput = z.infer<typeof saveOrderQuoteInputSchema>;

/** A saved set of cost lines for a garment type. */
export const priceTemplateSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000d1" }),
  name: z.string().min(1).max(MAX_LABEL_LENGTH).meta({ example: "Abaya, standard" }),
  garmentType: z.string().nullable().meta({ example: "Abaya" }),
  lines: z.array(quoteLineInputSchema),
  marginPercent: marginSchema,
  createdAt: z.iso.datetime({ offset: true }),
});

/** Parsed template. */
export type PriceTemplate = z.infer<typeof priceTemplateSchema>;

/** Body of POST /api/price-templates. */
export const createPriceTemplateInputSchema = z.object({
  name: z.string().trim().min(1).max(MAX_LABEL_LENGTH).meta({ example: "Abaya, standard" }),
  garmentType: z
    .string()
    .trim()
    .min(1)
    .max(MAX_LABEL_LENGTH)
    .nullable()
    .optional()
    .meta({ example: "Abaya" }),
  lines: z.array(quoteLineInputSchema).max(MAX_LINES),
  marginPercent: marginSchema,
});

/** Parsed template body. */
export type CreatePriceTemplateInput = z.infer<typeof createPriceTemplateInputSchema>;

/** Response of GET /api/price-templates. */
export const priceTemplateListSchema = z.object({ items: z.array(priceTemplateSchema) });

/** An earlier order of the same garment type, with what it sold for. */
export const similarPriceSchema = z.object({
  orderId: z.uuid(),
  number: z.number().int(),
  title: z.string(),
  pricePiastres: z.number().int().min(0),
  marginPercent: z
    .number()
    .int()
    .nullable()
    .meta({ description: "Markup on cost of its saved quote; null without a quote" }),
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .meta({ example: "2026-09", description: "Month it was created, in Cairo" }),
});

/** Parsed similar price. */
export type SimilarPrice = z.infer<typeof similarPriceSchema>;

/** Response of GET /api/orders/{id}/similar-prices. */
export const similarPriceListSchema = z.object({ items: z.array(similarPriceSchema) });

/** A delivered order that earned less than the loss threshold. */
export const lossOrderSchema = z.object({
  orderId: z.uuid(),
  number: z.number().int(),
  title: z.string(),
  clientName: z.string(),
  pricePiastres: z.number().int().min(0),
  costPiastres: z.number().int().min(0),
  marginPercent: z.number().int().meta({ description: "Markup on cost: (price - cost) / cost" }),
});

/** Parsed loss order. */
export type LossOrder = z.infer<typeof lossOrderSchema>;

/** Response of GET /api/orders/loss-list. */
export const lossOrderListSchema = z.object({ items: z.array(lossOrderSchema) });

/** Delivered orders with a markup under this percent are on the loss list. */
export const LOSS_MARGIN_PERCENT = 15;
