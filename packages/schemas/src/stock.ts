/** Fabric stock contract for /api/stock (SRS FR-WS-25): items the workshop holds, what moves them and a summary. */
import { z } from "zod";

/** Largest cost accepted, in piastres per metre or piece (10 million EGP): a typo guard, not a business limit. */
const MAX_PIASTRES = 1_000_000_000;
/** Largest quantity accepted in one movement, in centimetres or pieces. */
const MAX_QUANTITY = 100_000_000;
const MAX_NAME_LENGTH = 120;
const MAX_COLOUR_LENGTH = 60;
const MAX_LOCATION_LENGTH = 120;
const MAX_NOTE_LENGTH = 300;
const MAX_SEARCH_LENGTH = 80;
const MAX_WIDTH_CM = 1000;

/** What an item is. */
export const STOCK_KINDS = ["fabric", "lining", "accessory"] as const;
/** One item kind. */
export const stockKindSchema = z.enum(STOCK_KINDS).meta({ example: "fabric" });
/** Parsed item kind. */
export type StockKind = z.infer<typeof stockKindSchema>;

/** How the quantity is counted: whole centimetres of cloth, or pieces. */
export const STOCK_UNITS = ["cm", "piece"] as const;
/** One unit. */
export const stockUnitSchema = z.enum(STOCK_UNITS).meta({ example: "cm" });
/** Parsed unit. */
export type StockUnit = z.infer<typeof stockUnitSchema>;

/** What a movement does to the quantity. */
export const STOCK_MOVEMENT_KINDS = ["purchase", "use", "adjust"] as const;
/** One movement kind. */
export const stockMovementKindSchema = z.enum(STOCK_MOVEMENT_KINDS).meta({ example: "purchase" });
/** Parsed movement kind. */
export type StockMovementKind = z.infer<typeof stockMovementKindSchema>;

/** A whole-number cost in piastres per metre (unit `cm`) or per piece. */
const costSchema = z.number().int().min(0).max(MAX_PIASTRES).meta({ example: 12000 });
const nameSchema = z.string().trim().min(1).max(MAX_NAME_LENGTH).meta({ example: "Black crepe" });
const colourSchema = z.string().trim().min(1).max(MAX_COLOUR_LENGTH).meta({ example: "Black" });
const locationSchema = z.string().trim().min(1).max(MAX_LOCATION_LENGTH).meta({ example: "Shelf 2" });
const widthSchema = z.number().int().min(1).max(MAX_WIDTH_CM).meta({ example: 150 });
const lowAtSchema = z.number().int().min(0).max(MAX_QUANTITY).meta({ example: 500 });

/** A stock item as the API returns it. */
export const stockItemSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000a1" }),
  kind: stockKindSchema,
  name: nameSchema,
  colour: colourSchema.nullable(),
  widthCm: widthSchema.nullable(),
  unit: stockUnitSchema,
  quantity: z.number().int().min(0).meta({ example: 1200, description: "Centimetres or pieces, by `unit`" }),
  costPiastres: costSchema
    .nullable()
    .meta({ description: "Per metre (unit cm) or per piece; null when unknown" }),
  location: locationSchema.nullable(),
  lowAt: lowAtSchema
    .nullable()
    .meta({ description: "The item is low when its quantity is at or below this" }),
  archivedAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }).meta({ example: "2026-12-16T10:00:00.000Z" }),
  updatedAt: z.iso.datetime({ offset: true }).meta({ example: "2026-12-16T10:00:00.000Z" }),
});

/** Parsed stock item. */
export type StockItem = z.infer<typeof stockItemSchema>;

/** Body of POST /api/stock. The quantity starts at 0; add stock with a purchase movement. */
export const createStockItemInputSchema = z.object({
  kind: stockKindSchema,
  name: nameSchema,
  colour: colourSchema.optional(),
  widthCm: widthSchema.optional(),
  unit: stockUnitSchema,
  costPiastres: costSchema.optional(),
  location: locationSchema.optional(),
  lowAt: lowAtSchema.optional(),
});

/** Parsed create-item body. */
export type CreateStockItemInput = z.infer<typeof createStockItemInputSchema>;

/** Body of PATCH /api/stock/{id}: any field; `null` clears an optional one; `archived` hides or restores the item. */
export const updateStockItemInputSchema = z
  .object({
    kind: stockKindSchema,
    name: nameSchema,
    colour: colourSchema.nullable(),
    widthCm: widthSchema.nullable(),
    unit: stockUnitSchema,
    costPiastres: costSchema.nullable(),
    location: locationSchema.nullable(),
    lowAt: lowAtSchema.nullable(),
    archived: z.boolean(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "Send at least one field" });

/** Parsed update-item body. */
export type UpdateStockItemInput = z.infer<typeof updateStockItemInputSchema>;

/** Query of GET /api/stock. Archived items are hidden unless asked for. */
export const listStockQuerySchema = z.object({
  kind: stockKindSchema.optional(),
  q: z.string().trim().min(1).max(MAX_SEARCH_LENGTH).optional().meta({
    description: "Search in the name, colour and location",
  }),
  archived: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true")
    .meta({
      type: "string",
      enum: ["true", "false"],
      description: "`true` lists the archived items instead",
    }),
});

/** Parsed list-stock query. */
export type ListStockQuery = z.infer<typeof listStockQuerySchema>;

/** Response of GET /api/stock. */
export const stockItemListSchema = z.object({ items: z.array(stockItemSchema) });

/** A movement as the API returns it; `quantity` is signed (a use is negative). */
export const stockMovementSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000b1" }),
  itemId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000a1" }),
  kind: stockMovementKindSchema,
  quantity: z
    .number()
    .int()
    .meta({ example: 3000, description: "Signed: a use or a negative adjust is below 0" }),
  orderId: z
    .uuid()
    .nullable()
    .meta({ description: "The order a use was for; cleared if the order is deleted" }),
  costPiastres: costSchema.nullable().meta({ description: "Unit cost paid, on a purchase" }),
  note: z.string().nullable().meta({ example: "Counted again" }),
  at: z.iso.datetime({ offset: true }).meta({ example: "2026-12-16T10:00:00.000Z" }),
  by: z.uuid().nullable().meta({ description: "Who recorded it; null after that account is deleted" }),
});

/** Parsed movement. */
export type StockMovement = z.infer<typeof stockMovementSchema>;

/** Amount of a purchase or use: a whole number above zero (the API signs it). */
const amountSchema = z.number().int().min(1).max(MAX_QUANTITY).meta({ example: 3000 });

/**
 * Body of POST /api/stock/{id}/movements. A purchase adds `quantity`, a use takes it (optionally for an order), an
 * adjust adds a signed non-zero `quantity` and needs a note.
 */
export const createStockMovementInputSchema = z
  .object({
    kind: stockMovementKindSchema,
    quantity: z.number().int().min(-MAX_QUANTITY).max(MAX_QUANTITY),
    orderId: z.uuid().optional(),
    costPiastres: costSchema.optional(),
    note: z.string().trim().min(1).max(MAX_NOTE_LENGTH).optional().meta({ example: "Counted again" }),
  })
  .superRefine((value, ctx) => {
    /**
     * Adds one error on a field.
     *
     * @param path - Field name.
     * @param message - What is wrong.
     */
    const issue = (path: string, message: string): void => {
      ctx.addIssue({ code: "custom", path: [path], message });
    };
    if (value.kind === "adjust") {
      if (value.quantity === 0) issue("quantity", "An adjustment cannot be 0");
      if (!value.note) issue("note", "An adjustment needs a note");
    } else if (!amountSchema.safeParse(value.quantity).success) {
      issue("quantity", "Send a quantity above 0; a use is taken off by the API");
    }
    if (value.kind !== "use" && value.orderId) issue("orderId", "Only a use can name an order");
    if (value.kind !== "purchase" && value.costPiastres !== undefined)
      issue("costPiastres", "Only a purchase has a cost");
  });

/** Parsed create-movement body. */
export type CreateStockMovementInput = z.infer<typeof createStockMovementInputSchema>;

/** Response of POST /api/stock/{id}/movements: the stored movement and the item with its new quantity. */
export const stockMovementResultSchema = z.object({ movement: stockMovementSchema, item: stockItemSchema });

/** A use of stock on an order: the movement plus the item it took from (for the order page). */
export const orderStockUseSchema = stockMovementSchema.extend({
  itemName: nameSchema,
  itemColour: colourSchema.nullable(),
  itemUnit: stockUnitSchema,
});

/** Parsed use of stock on an order. */
export type OrderStockUse = z.infer<typeof orderStockUseSchema>;

/** Response of GET /api/orders/{id}/stock-uses, newest first. */
export const orderStockUseListSchema = z.object({ items: z.array(orderStockUseSchema) });

/** Response of GET /api/stock/{id}/movements, newest first. */
export const stockMovementListSchema = z.object({ items: z.array(stockMovementSchema) });

/** Response of GET /api/stock/summary. `valuePiastres` is null when the caller may not see money. */
export const stockSummarySchema = z.object({
  count: z.number().int().min(0).meta({ description: "Items that are not archived" }),
  lowItems: z.array(stockItemSchema).meta({ description: "Items at or below their low level, fewest first" }),
  valuePiastres: z.number().int().min(0).nullable().meta({ example: 4500000 }),
});

/** Parsed stock summary. */
export type StockSummary = z.infer<typeof stockSummarySchema>;
