/** Drizzle mirror of public.workshop_reports and public.workshop_report_counters (supabase/migrations is the source of truth). */
import type { ReportInclude, ReportKind } from "@tafsila/schemas";
import {
  date,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/** public.workshop_reports (the log is immutable: users insert and read) */
export const workshopReports = pgTable("workshop_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  year: smallint("year").notNull(),
  seq: integer("seq").notNull(),
  kind: text("kind").$type<ReportKind>().notNull(),
  clientId: uuid("client_id"),
  fromDay: date("from_day", { mode: "string" }).notNull(),
  toDay: date("to_day", { mode: "string" }).notNull(),
  include: jsonb("include").$type<ReportInclude>().notNull(),
  sentVia: text("sent_via").$type<"whatsapp" | "print">(),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});

/** public.workshop_report_counters: the last sequence number handed out per workshop and year. */
export const workshopReportCounters = pgTable(
  "workshop_report_counters",
  {
    ownerId: uuid("owner_id").notNull(),
    year: smallint("year").notNull(),
    lastNo: integer("last_no").notNull(),
  },
  (table) => [primaryKey({ columns: [table.ownerId, table.year] })],
);
