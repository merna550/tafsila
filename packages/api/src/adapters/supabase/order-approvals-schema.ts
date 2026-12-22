/** Drizzle mirror of the columns of public.order_approvals an owner may read (never `token_hash`; supabase/migrations is the source of truth). */
import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** public.order_approvals as the owner sees it: the token hash is not selectable by users, so it is not mirrored. */
export const orderApprovals = pgTable("order_approvals", {
  id: uuid("id").primaryKey(),
  orderId: uuid("order_id").notNull(),
  ownerId: uuid("owner_id").notNull(),
  snapshot: jsonb("snapshot").notNull(),
  status: text("status").notNull(),
  note: text("note"),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull(),
  openedAt: timestamp("opened_at", { withTimezone: true, mode: "date" }),
  notedAt: timestamp("noted_at", { withTimezone: true, mode: "date" }),
  approvedAt: timestamp("approved_at", { withTimezone: true, mode: "date" }),
});
