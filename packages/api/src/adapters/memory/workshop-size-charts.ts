/** The workshop part of the in-memory size chart repository: charts per owner, visible like the database policies say. */
import type { WorkshopSizeChart, WorkshopSizeChartItem } from "@tafsila/schemas";
import type { SizeChartRepository, WorkshopChartDraft } from "../../ports/size-chart-repository";
import { orderAndBase } from "../chart-defaults";
import type { ChartRow, MemoryOptions, MemoryStore } from "./memory-store";

/** Edit time used for a chart nobody has saved yet (the migration's insert time in the database). */
export const NEVER_EDITED = "1970-01-01T00:00:00.000Z";

/**
 * Maps a stored chart to the workshop chart the API returns.
 *
 * @param row - Stored chart.
 * @returns The chart; a row without order fields gets the order the database backfills.
 */
function toWorkshop(row: ChartRow): WorkshopSizeChart {
  const { sizeOrder, baseSize } = row.sizeOrder
    ? { sizeOrder: [...row.sizeOrder], baseSize: row.baseSize ?? (row.sizeOrder[0] as string) }
    : orderAndBase(Object.keys(row.sizes));
  const edited = Object.fromEntries(
    Object.entries(row.edited ?? {}).map(([size, fields]) => [size, [...fields]]),
  );
  return {
    id: row.id,
    name: row.name,
    labelling: row.labelling ?? "letters",
    sizeOrder,
    baseSize,
    sizes: row.sizes,
    edited: edited as WorkshopSizeChart["edited"],
    isSystem: row.ownerId === undefined,
    updatedAt: row.updatedAt ?? NEVER_EDITED,
  };
}

/**
 * Maps a stored chart to a list item.
 *
 * @param row - Stored chart.
 * @returns The item without measurements.
 */
function toItem(row: ChartRow): WorkshopSizeChartItem {
  const chart = toWorkshop(row);
  return {
    id: chart.id,
    name: chart.name,
    labelling: chart.labelling,
    baseSize: chart.baseSize,
    sizeCount: chart.sizeOrder.length,
    isSystem: chart.isSystem,
    updatedAt: chart.updatedAt,
  };
}

/**
 * Creates the five workshop methods over the shared store.
 *
 * @param store - Shared fake database.
 * @param options - Time source and id source.
 * @returns The workshop methods of the repository.
 */
export function createWorkshopMethods(
  store: MemoryStore,
  options: MemoryOptions,
): Pick<
  SizeChartRepository,
  "listWorkshop" | "getWorkshop" | "createWorkshop" | "replaceWorkshop" | "removeWorkshop"
> {
  const now = options.now ?? (() => new Date());
  const newId = options.newId ?? (() => crypto.randomUUID());
  /**
   * Builds a stored row from a draft.
   *
   * @param id - Row id.
   * @param ownerId - Owner.
   * @param draft - The chart.
   * @returns The row.
   */
  const toRow = (id: string, ownerId: string, draft: WorkshopChartDraft): ChartRow => ({
    id,
    name: draft.name,
    sizes: draft.sizes,
    ownerId,
    labelling: draft.labelling,
    sizeOrder: [...draft.sizeOrder],
    baseSize: draft.baseSize,
    edited: draft.edited,
    updatedAt: now().toISOString(),
    updatedBy: ownerId,
  });
  return {
    listWorkshop: (ctx) => {
      const mine = store.sizeCharts.filter((row) => row.ownerId === ctx.userId);
      const systemChart = store.sizeCharts.find((row) => row.ownerId === undefined);
      const system = systemChart ? [systemChart] : [];
      const newest = [...mine].sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
      return Promise.resolve([...system, ...newest].map(toItem));
    },
    getWorkshop: (ctx, id) => {
      const row = store.sizeCharts.find(
        (chart) => chart.id === id && (chart.ownerId === undefined || chart.ownerId === ctx.userId),
      );
      return Promise.resolve(row ? toWorkshop(row) : undefined);
    },
    createWorkshop: (ctx, draft) => {
      const row = toRow(newId(), ctx.userId, draft);
      store.sizeCharts.push(row);
      return Promise.resolve(toWorkshop(row));
    },
    replaceWorkshop: (ctx, id, draft) => {
      const index = store.sizeCharts.findIndex((chart) => chart.id === id && chart.ownerId === ctx.userId);
      if (index === -1) return Promise.resolve(undefined);
      const row = toRow(id, ctx.userId, draft);
      store.sizeCharts[index] = row;
      return Promise.resolve(toWorkshop(row));
    },
    removeWorkshop: (ctx, id) => {
      const index = store.sizeCharts.findIndex((chart) => chart.id === id && chart.ownerId === ctx.userId);
      if (index === -1) return Promise.resolve(false);
      store.sizeCharts.splice(index, 1);
      return Promise.resolve(true);
    },
  };
}
