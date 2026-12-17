/** Drizzle mirror of public.portfolio_items (supabase/migrations is the source of truth). */
import { boolean, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** public.portfolio_items (the limit trigger refuses the 25th row per workshop) */
export const portfolioItems = pgTable("portfolio_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  orderId: uuid("order_id"),
  photoPath: text("photo_path").notNull(),
  caption: text("caption").notNull().default(""),
  position: integer("position").notNull(),
  confirmed: boolean("confirmed").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});
