/** Drizzle mirror of public.order_quotes and public.price_templates (supabase/migrations is the source of truth). */
import type { QuoteLine, QuoteLineInput } from "@tafsila/schemas";
import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** public.order_quotes: one cost build-up per order, last save wins. */
export const orderQuotes = pgTable("order_quotes", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull(),
  ownerId: uuid("owner_id").notNull(),
  lines: jsonb("lines").$type<QuoteLine[]>().notNull(),
  overheadPercent: integer("overhead_percent").notNull(),
  costPiastres: integer("cost_piastres").notNull(),
  marginPercent: integer("margin_percent").notNull(),
  suggestedPiastres: integer("suggested_piastres").notNull(),
  finalPiastres: integer("final_piastres").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});

/** public.price_templates: named sets of cost lines. */
export const priceTemplates = pgTable("price_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  name: text("name").notNull(),
  garmentType: text("garment_type"),
  lines: jsonb("lines").$type<QuoteLineInput[]>().notNull(),
  marginPercent: integer("margin_percent").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});
