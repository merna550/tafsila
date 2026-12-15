/** Drizzle mirror of public.size_charts (supabase/migrations is the source of truth; schema.test.ts compares the columns). */
import type { SizeChart } from "@tafsila/schemas";
import { boolean, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** public.size_charts */
export const sizeCharts = pgTable("size_charts", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  sizes: jsonb("sizes").$type<SizeChart>().notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  ownerId: uuid("owner_id"),
  labelling: text("labelling", { enum: ["letters", "numbers", "ages"] })
    .notNull()
    .default("letters"),
  sizeOrder: text("size_order").array().notNull(),
  baseSize: text("base_size").notNull(),
  edited: jsonb("edited").$type<Record<string, string[]>>().notNull().default({}),
  updatedBy: uuid("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});
