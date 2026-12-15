/** Size chart repository port: reads the system's default size chart (system data) and lets an admin replace it. */
import type {
  SizeChartResponse,
  SizeLabelling,
  UpdateSizeChartInput,
  WorkshopSizeChart,
  WorkshopSizeChartItem,
} from "@tafsila/schemas";
import type { AuthContext } from "./token-verifier";

/** The default chart with its edit trail, as the admin editor needs it. */
export interface SizeChartRecord extends SizeChartResponse {
  /** When the chart was last saved (ISO). */
  readonly updatedAt: string;
  /** Id of the admin who saved it last; null for the seeded chart or a deleted editor. */
  readonly updatedBy: string | null;
}

/** What a workshop chart holds when it is created or replaced (`id`, `isSystem` and `updatedAt` are the database's). */
export type WorkshopChartDraft = Pick<
  WorkshopSizeChart,
  "name" | "sizeOrder" | "baseSize" | "sizes" | "edited"
> & { readonly labelling: SizeLabelling };

/** Reads size charts for everyone and writes the default one for admins (#32). */
export interface SizeChartRepository {
  /**
   * Reads the default system chart.
   *
   * @param ctx - Verified caller.
   * @returns The chart, or undefined when none is marked default.
   */
  getDefault(ctx: AuthContext): Promise<SizeChartResponse | undefined>;
  /**
   * Reads the default chart with who saved it and when.
   *
   * @param ctx - Verified caller.
   * @returns The record, or undefined when none is marked default.
   */
  getDefaultRecord(ctx: AuthContext): Promise<SizeChartRecord | undefined>;
  /**
   * Replaces the sizes (and the name, when given) of the default chart and writes one `size_chart.updated` audit row
   * with the chart before and after, in one transaction. The database refuses a caller who is not an admin.
   *
   * @param admin - Verified admin (the audit row's `who`).
   * @param input - New sizes and optional new name.
   * @returns The saved record, or undefined when no default chart exists (nothing is written).
   * @throws {AppError} FORBIDDEN when the database says the caller is not an admin.
   */
  replaceDefault(admin: AuthContext, input: UpdateSizeChartInput): Promise<SizeChartRecord | undefined>;
  /**
   * Lists the system default chart and the caller's own charts (system first, then newest saved first).
   *
   * @param ctx - Verified caller.
   * @returns One item per chart, without measurements.
   */
  listWorkshop(ctx: AuthContext): Promise<WorkshopSizeChartItem[]>;
  /**
   * Reads one chart the caller may see: a system chart or her own.
   *
   * @param ctx - Verified caller.
   * @param id - Chart id.
   * @returns The chart, or undefined when missing or another workshop's.
   */
  getWorkshop(ctx: AuthContext, id: string): Promise<WorkshopSizeChart | undefined>;
  /**
   * Creates a chart owned by the caller.
   *
   * @param ctx - Verified caller (the owner).
   * @param draft - The chart.
   * @returns The saved chart.
   */
  createWorkshop(ctx: AuthContext, draft: WorkshopChartDraft): Promise<WorkshopSizeChart>;
  /**
   * Replaces one of the caller's own charts. A system chart or another workshop's chart is never changed.
   *
   * @param ctx - Verified caller.
   * @param id - Chart id.
   * @param draft - The whole new chart.
   * @returns The saved chart, or undefined when no chart of hers has that id.
   */
  replaceWorkshop(
    ctx: AuthContext,
    id: string,
    draft: WorkshopChartDraft,
  ): Promise<WorkshopSizeChart | undefined>;
  /**
   * Deletes one of the caller's own charts.
   *
   * @param ctx - Verified caller.
   * @param id - Chart id.
   * @returns True when a chart was deleted.
   */
  removeWorkshop(ctx: AuthContext, id: string): Promise<boolean>;
}
