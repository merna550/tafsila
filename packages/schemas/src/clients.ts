/** Client contract for /api/clients (SRS FR-MEAS-04): a person the tailor sews for. */
import { z } from "zod";
import { orderStageSchema } from "./order";
import { pageOf, pageQuerySchema } from "./pagination";
import { phoneInputSchema } from "./phone";

/** A client counts as "old measurements" when her newest set is older than this many days, or she has none. */
export const MEASUREMENTS_STALE_DAYS = 180;

/** Limits of the workshop fields. */
const MAX_AREA_LENGTH = 60;
const MAX_TAG_LENGTH = 30;
const MAX_TAGS = 5;

/** Longest client name and note accepted. */
const MAX_NAME_LENGTH = 120;
const MAX_NOTES_LENGTH = 2000;

/** A client name: trimmed, 1 to 120 characters. */
const nameSchema = z.string().trim().min(1).max(MAX_NAME_LENGTH).meta({ example: "منى أحمد" });

/** Free notes about the client; null clears them. */
const notesSchema = z.string().trim().max(MAX_NOTES_LENGTH).meta({ example: "تفضل الأكمام الواسعة" });

/** Area of the client (a neighbourhood or city): trimmed, 1 to 60 characters. */
const areaSchema = z.string().trim().min(1).max(MAX_AREA_LENGTH).meta({ example: "مدينة نصر" });

/** Tags: up to 5 trimmed labels of 1 to 30 characters; duplicates are removed. */
const tagsSchema = z
  .array(z.string().trim().min(1).max(MAX_TAG_LENGTH))
  .max(MAX_TAGS)
  .transform((tags) => [...new Set(tags)])
  .meta({ example: ["VIP", "عروس"] });

/** What the list screen shows about a client, computed by the API in one query per page. */
export const clientSummarySchema = z.object({
  measurementSetCount: z.number().int().min(0).meta({ example: 2 }),
  latestSizeLabel: z
    .string()
    .nullable()
    .meta({ example: "M", description: "Size label of the newest set; null when it has none" }),
  lastMeasurementAt: z.iso
    .datetime()
    .nullable()
    .meta({ example: "2026-10-11T10:00:00.000Z", description: "When the newest set was saved" }),
  ordersCount: z.number().int().min(0).meta({ example: 3 }),
  lastOrder: z
    .object({
      id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000b1" }),
      title: z.string().meta({ example: "فستان سهرة" }),
      stage: orderStageSchema,
    })
    .nullable()
    .meta({ description: "Newest order by creation date; null when she has none" }),
  balancePiastres: z
    .number()
    .int()
    .min(0)
    .meta({ example: 60000, description: "Sum of price minus paid over all her orders, in piastres" }),
  overdue: z.boolean().meta({
    example: false,
    description:
      "True when one of her orders is late: remaining above 0 and (due date passed or delivered), ADR-410 point 5",
  }),
});

/** Parsed client summary. */
export type ClientSummary = z.infer<typeof clientSummarySchema>;

/** A client as the API returns it. */
export const clientSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000a1" }),
  name: nameSchema,
  notes: notesSchema.nullable(),
  phone: z.string().nullable().meta({ example: "+201000000011", description: "E.164, null when unknown" }),
  area: areaSchema.nullable(),
  tags: z.array(z.string()).meta({ example: ["VIP"] }),
  createdAt: z.iso.datetime().meta({ example: "2026-10-11T10:00:00.000Z" }),
  summary: clientSummarySchema,
});

/** Parsed client. */
export type Client = z.infer<typeof clientSchema>;

/** Body of POST /api/clients. */
export const createClientInputSchema = z.object({
  name: nameSchema,
  notes: notesSchema.optional(),
  phone: phoneInputSchema
    .optional()
    .meta({ description: "Egyptian mobile or international +/00 number; stored as E.164" }),
  area: areaSchema.optional(),
  tags: tagsSchema.optional(),
});

/** Parsed create-client body. */
export type CreateClientInput = z.infer<typeof createClientInputSchema>;

/** Body of PATCH /api/clients/{id}: at least one field. */
export const updateClientInputSchema = z
  .object({
    name: nameSchema.optional(),
    notes: notesSchema.nullable().optional(),
    phone: phoneInputSchema.nullable().optional().meta({ description: "null clears the phone" }),
    area: areaSchema.nullable().optional(),
    tags: tagsSchema.optional().meta({ description: "[] clears the tags" }),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Send at least one of name, notes, phone, area or tags",
  });

/** Parsed update-client body. */
export type UpdateClientInput = z.infer<typeof updateClientInputSchema>;

/** Query of GET /api/clients. */
export const listClientsQuerySchema = pageQuerySchema.extend({
  q: z
    .string()
    .trim()
    .max(MAX_NAME_LENGTH)
    .optional()
    .meta({ example: "منى", description: "Name or phone search (phone from 4 digits)" }),
  filter: z
    .enum(["open", "owes", "old_measurements"])
    .optional()
    .meta({
      description: `open: has an undelivered order; owes: balance above zero; old_measurements: no set or newest older than ${MEASUREMENTS_STALE_DAYS} days`,
    }),
});

/** Parsed list-clients query. */
export type ListClientsQuery = z.infer<typeof listClientsQuerySchema>;

/** Response of GET /api/clients. */
export const clientPageSchema = pageOf(clientSchema);

/** Most rows one import call accepts. */
export const MAX_IMPORT_ROWS = 500;

/** One row of the import: a name and a phone, optionally an area. */
export const importClientRowSchema = z.object({
  name: nameSchema,
  phone: phoneInputSchema.meta({ description: "Raw text from the file or contact; normalised by the API" }),
  area: areaSchema.optional(),
});

/** Parsed import row. */
export type ImportClientRow = z.infer<typeof importClientRowSchema>;

/** Body of POST /api/clients/import. */
export const importClientsInputSchema = z.object({
  clients: z.array(importClientRowSchema).min(1).max(MAX_IMPORT_ROWS),
  dryRun: z
    .boolean()
    .default(false)
    .meta({ description: "true reports what would happen and writes nothing" }),
});

/** Parsed import body. */
export type ImportClientsInput = z.infer<typeof importClientsInputSchema>;

/** What happened to one import row. */
export const importRowStatusSchema = z.enum([
  "new",
  "created",
  "phone_taken",
  "duplicate_in_file",
  "invalid_phone",
]);

/** Status of one import row. */
export type ImportRowStatus = z.infer<typeof importRowStatusSchema>;

/** Response of POST /api/clients/import. */
export const importClientsResultSchema = z.object({
  rows: z.array(
    z.object({
      index: z.number().int().min(0).meta({ description: "Position of the row in the request" }),
      status: importRowStatusSchema.meta({
        description:
          "new: would be created (dry run); created; phone_taken: she already has this number; duplicate_in_file: same number earlier in the request; invalid_phone",
      }),
      phone: z
        .string()
        .nullable()
        .meta({ example: "+201000000011", description: "Normalised E.164; null when invalid" }),
      clientId: z.uuid().nullable().meta({ description: "Id of the created client; null otherwise" }),
    }),
  ),
  createdCount: z.number().int().min(0),
  skippedCount: z.number().int().min(0),
  remaining: z
    .number()
    .int()
    .min(0)
    .nullable()
    .meta({ description: "How many more clients the plan allows after this call; null = unlimited" }),
});

/** Parsed import result. */
export type ImportClientsResult = z.infer<typeof importClientsResultSchema>;
