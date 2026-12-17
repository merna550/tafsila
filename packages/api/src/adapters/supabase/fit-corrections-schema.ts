/** Drizzle mirror of public.fit_corrections (supabase/migrations is the source of truth). */
import { integer, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** public.fit_corrections: the deltas noted at a fitting; `applied_version_id` is set when they became a version. */
export const fitCorrections = pgTable("fit_corrections", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull(),
  ownerId: uuid("owner_id").notNull(),
  position: smallint("position").notNull(),
  measurementKey: text("measurement_key").notNull(),
  deltaMm: integer("delta_mm").notNull(),
  note: text("note"),
  appliedVersionId: uuid("applied_version_id"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});
