/** Workshop size chart contracts (SRS FR-WS-14, FR-WS-15): private charts, copy/CSV creation, grading. */
import { z } from "zod";
import { sizeChartIssueSchema } from "./admin";
import { MEASUREMENT_FIELDS, type MeasurementField } from "./measurements";
import { sizeChartSchema } from "./size-chart";

/** How the sizes of a workshop chart are named. */
export const sizeLabellingSchema = z.enum(["letters", "numbers", "ages"]);

/** Parsed size labelling. */
export type SizeLabelling = z.infer<typeof sizeLabellingSchema>;

/** Most sizes one chart holds (also a database check). */
export const MAX_CHART_SIZES = 30;

/** Longest chart name. */
const MAX_NAME_LENGTH = 120;

/** Longest CSV body accepted, in characters. */
const MAX_CSV_LENGTH = 65_536;

/** Largest grading step per size, in millimetres. */
const MAX_STEP_MM = 100;

/** Longest size label. */
const MAX_LABEL_LENGTH = 12;

/** A size label: trimmed, 1 to 12 characters. */
export const sizeLabelSchema = z.string().trim().min(1).max(MAX_LABEL_LENGTH).meta({ example: "M" });

/** A chart name: trimmed, 1 to 80 characters. */
const chartNameSchema = z.string().trim().min(1).max(MAX_NAME_LENGTH).meta({ example: "عبايات المصنع" });

/** Size labels in reading order (no repeats). */
const sizeOrderSchema = z
  .array(sizeLabelSchema)
  .min(1)
  .max(MAX_CHART_SIZES)
  .refine((labels) => new Set(labels).size === labels.length, { message: "Size labels must be unique" });

/** The measurement names that grading and editing refer to. */
const measurementNameSchema = z.enum(
  MEASUREMENT_FIELDS as readonly [MeasurementField, ...MeasurementField[]],
);

/** One size as the examples show it (keeps the generated Postman collection stable: an open-ended record gets a random number of sample keys). */
const EXAMPLE_SIZES = {
  M: {
    unit: "mm",
    height: 1600,
    bust: 960,
    highBust: 910,
    underBust: 800,
    waist: 780,
    hip: 1040,
    hipDepth: 205,
    neck: 365,
    shoulderWidth: 385,
    backLength: 395,
    frontLength: 435,
    bustPointDistance: 190,
    bustHeight: 250,
    armLength: 575,
    upperArm: 295,
    wrist: 160,
    waistToKnee: 570,
    waistToFloor: 1000,
  },
};

/** A workshop's chart (or the system chart, `isSystem`) as the API returns it. */
export const workshopSizeChartSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000d1" }),
  name: chartNameSchema,
  labelling: sizeLabellingSchema,
  sizeOrder: sizeOrderSchema,
  baseSize: sizeLabelSchema,
  sizes: sizeChartSchema.meta({ example: EXAMPLE_SIZES }),
  edited: z.record(z.string(), z.array(measurementNameSchema)).meta({ example: { L: ["waist"] } }),
  isSystem: z.boolean(),
  updatedAt: z.iso.datetime().meta({ example: "2026-12-16T10:00:00.000Z" }),
});

/** Parsed workshop chart. */
export type WorkshopSizeChart = z.infer<typeof workshopSizeChartSchema>;

/** A chart in the list: no measurements. */
export const workshopSizeChartItemSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000d1" }),
  name: chartNameSchema,
  labelling: sizeLabellingSchema,
  baseSize: sizeLabelSchema,
  sizeCount: z.number().int().min(1).max(MAX_CHART_SIZES),
  isSystem: z.boolean(),
  updatedAt: z.iso.datetime().meta({ example: "2026-12-16T10:00:00.000Z" }),
});

/** Parsed list item. */
export type WorkshopSizeChartItem = z.infer<typeof workshopSizeChartItemSchema>;

/** Response of GET /api/size-charts. */
export const workshopSizeChartListSchema = z.object({ items: z.array(workshopSizeChartItemSchema) });

/** Where a new chart starts from. */
export const sizeChartSourceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("standard") }),
  z.object({
    kind: z.literal("copy"),
    chartId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000d1" }),
  }),
  z.object({
    kind: z.literal("csv"),
    csv: z.string().min(1).max(MAX_CSV_LENGTH).meta({ example: "measurement,S,M\r\nbust,84,92\r\n" }),
  }),
]);

/** Body of POST /api/size-charts. `baseSize` defaults to the middle size. */
export const createSizeChartInputSchema = z.object({
  name: chartNameSchema,
  labelling: sizeLabellingSchema,
  baseSize: sizeLabelSchema.optional(),
  from: sizeChartSourceSchema,
});

/** Parsed create body. */
export type CreateSizeChartInput = z.infer<typeof createSizeChartInputSchema>;

/** Body of PUT /api/size-charts/{id}: the whole chart (`sizeOrder` and the keys of `sizes` are the same set). */
export const updateWorkshopSizeChartInputSchema = z.object({
  name: chartNameSchema,
  labelling: sizeLabellingSchema,
  baseSize: sizeLabelSchema,
  sizeOrder: sizeOrderSchema,
  sizes: sizeChartSchema.meta({ example: EXAMPLE_SIZES }),
});

/** Parsed update body. */
export type UpdateWorkshopSizeChartInput = z.infer<typeof updateWorkshopSizeChartInputSchema>;

/** Body of POST /api/size-charts/{id}/grade: millimetres per size step by measurement (at least one). */
export const gradeSizeChartInputSchema = z.object({
  steps: z
    .partialRecord(measurementNameSchema, z.number().int().min(-MAX_STEP_MM).max(MAX_STEP_MM))
    .refine((steps) => Object.values(steps).length > 0, {
      message: "At least one step is needed",
    })
    .meta({ example: { bust: 40, waist: 40 } }),
  apply: z.boolean().meta({ description: "false previews without saving" }),
});

/** Parsed grade body. */
export type GradeSizeChartInput = z.infer<typeof gradeSizeChartInputSchema>;

/** A saved or previewed chart with the warnings the engine gave (response of POST, PUT and grade). */
export const workshopSizeChartResultSchema = z.object({
  chart: workshopSizeChartSchema,
  warnings: z.array(sizeChartIssueSchema),
});

/** Parsed chart with warnings. */
export type WorkshopSizeChartResult = z.infer<typeof workshopSizeChartResultSchema>;
