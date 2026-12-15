/** Drizzle mirror of public.order_events, the append-only order history (supabase/migrations is the source of truth). */
import type { OrderEvent, OrderStage } from "@tafsila/schemas";
import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** public.order_events (append-only; users can only read it, triggers write it) */
export const orderEvents = pgTable("order_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull(),
  ownerId: uuid("owner_id").notNull(),
  kind: text("kind").$type<OrderEvent["kind"]>().notNull(),
  fromStage: text("from_stage").$type<OrderStage>(),
  toStage: text("to_stage").$type<OrderStage>(),
  actorId: uuid("actor_id"),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  at: timestamp("at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});
