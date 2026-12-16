/** Drizzle mirror of public.stock_items and public.stock_movements (supabase/migrations is the source of truth). */
import type { StockKind, StockMovementKind, StockUnit } from "@tafsila/schemas";
import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** public.stock_items (users never write `quantity`: the movements trigger does) */
export const stockItems = pgTable("stock_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  kind: text("kind").$type<StockKind>().notNull(),
  name: text("name").notNull(),
  colour: text("colour"),
  widthCm: integer("width_cm"),
  unit: text("unit").$type<StockUnit>().notNull(),
  quantity: integer("quantity").notNull().default(0),
  costPiastres: integer("cost_piastres"),
  location: text("location"),
  lowAt: integer("low_at"),
  archivedAt: timestamp("archived_at", { withTimezone: true, mode: "date" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});

/** public.stock_movements (append-only: users insert and read, nothing updates or deletes a row) */
export const stockMovements = pgTable("stock_movements", {
  id: uuid("id").primaryKey().defaultRandom(),
  itemId: uuid("item_id").notNull(),
  ownerId: uuid("owner_id").notNull(),
  kind: text("kind").$type<StockMovementKind>().notNull(),
  quantity: integer("quantity").notNull(),
  orderId: uuid("order_id"),
  costPiastres: integer("cost_piastres"),
  note: text("note"),
  at: timestamp("at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  by: uuid("by"),
});
