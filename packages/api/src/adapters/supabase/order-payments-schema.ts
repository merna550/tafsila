/** Drizzle mirror of public.order_payments, the payments ledger (supabase/migrations is the source of truth). */
import type { OrderPaymentMethod } from "@tafsila/schemas";
import { date, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** public.order_payments (users insert and void; they never delete or change an amount) */
export const orderPayments = pgTable("order_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull(),
  ownerId: uuid("owner_id").notNull(),
  amountPiastres: integer("amount_piastres").notNull(),
  method: text("method").$type<OrderPaymentMethod>().notNull(),
  paidOn: date("paid_on", { mode: "string" }).notNull(),
  receivedBy: text("received_by").notNull(),
  note: text("note"),
  voidedAt: timestamp("voided_at", { withTimezone: true, mode: "date" }),
  voidReason: text("void_reason"),
  voidedBy: uuid("voided_by"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});
