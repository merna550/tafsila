/** Drizzle queries of the workshop's own size charts (FR-WS-14): every query runs as the user through withUser, so RLS decides what is visible. */
import { sizeChartSchema, type WorkshopSizeChart, type WorkshopSizeChartItem } from "@tafsila/schemas";
import { and, desc, eq, isNotNull, isNull, or } from "drizzle-orm";
import type { SizeChartRepository, WorkshopChartDraft } from "../../ports/size-chart-repository";
import { sizeCharts } from "./size-charts-schema";
import type { WithUser } from "./with-user";

/** The workshop part of the size chart repository port. */
type WorkshopQueries = Pick<
  SizeChartRepository,
  "listWorkshop" | "getWorkshop" | "createWorkshop" | "replaceWorkshop" | "removeWorkshop"
>;

/** Rows of the default system chart. */
const isDefaultSystemChart = and(eq(sizeCharts.isDefault, true), isNull(sizeCharts.ownerId));

/** A chart row as the database returns it. */
type ChartDbRow = typeof sizeCharts.$inferSelect;

/**
 * Maps a row to the workshop chart the API returns.
 *
 * @param row - Database row.
 * @returns The chart with parsed sizes and an ISO date.
 */
function toWorkshop(row: ChartDbRow): WorkshopSizeChart {
  return {
    id: row.id,
    name: row.name,
    labelling: row.labelling,
    sizeOrder: row.sizeOrder,
    baseSize: row.baseSize,
    sizes: sizeChartSchema.parse(row.sizes),
    edited: row.edited as WorkshopSizeChart["edited"],
    isSystem: row.ownerId === null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Maps a row to a list item (the sizes are only counted).
 *
 * @param row - Database row.
 * @returns The list item.
 */
function toItem(row: ChartDbRow): WorkshopSizeChartItem {
  return {
    id: row.id,
    name: row.name,
    labelling: row.labelling,
    baseSize: row.baseSize,
    sizeCount: row.sizeOrder.length,
    isSystem: row.ownerId === null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Creates the workshop chart queries.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns The five workshop methods of the repository.
 */
export function createWorkshopSizeChartQueries(withUser: WithUser): WorkshopQueries {
  return {
    listWorkshop: (ctx) =>
      withUser(ctx, async (tx) => {
        const rows = await tx
          .select()
          .from(sizeCharts)
          .where(or(isDefaultSystemChart, isNotNull(sizeCharts.ownerId)))
          .orderBy(desc(isNull(sizeCharts.ownerId)), desc(sizeCharts.updatedAt), desc(sizeCharts.id));
        return rows.map(toItem);
      }),
    getWorkshop: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx.select().from(sizeCharts).where(eq(sizeCharts.id, id));
        return row ? toWorkshop(row) : undefined;
      }),
    createWorkshop: (ctx, draft: WorkshopChartDraft) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .insert(sizeCharts)
          .values({ ...draft, ownerId: ctx.userId, updatedBy: ctx.userId })
          .returning();
        if (!row) throw new Error("insert returned no row");
        return toWorkshop(row);
      }),
    replaceWorkshop: (ctx, id, draft: WorkshopChartDraft) =>
      withUser(ctx, async (tx) => {
        // RLS lets her update only charts of her workshop; the owner check keeps a system chart out even for an admin.
        const [row] = await tx
          .update(sizeCharts)
          .set({ ...draft, updatedBy: ctx.userId, updatedAt: new Date() })
          .where(and(eq(sizeCharts.id, id), isNotNull(sizeCharts.ownerId)))
          .returning();
        return row ? toWorkshop(row) : undefined;
      }),
    removeWorkshop: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const rows = await tx
          .delete(sizeCharts)
          .where(and(eq(sizeCharts.id, id), isNotNull(sizeCharts.ownerId)))
          .returning({ id: sizeCharts.id });
        return rows.length > 0;
      }),
  };
}
