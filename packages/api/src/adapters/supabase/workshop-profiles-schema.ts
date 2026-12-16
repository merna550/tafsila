/** Drizzle mirror of public.workshop_profiles (supabase/migrations is the source of truth). */
import { boolean, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** public.workshop_profiles (one row per workshop owner; the trigger sets `slug_locked` and `updated_at`) */
export const workshopProfiles = pgTable("workshop_profiles", {
  ownerId: uuid("owner_id").primaryKey(),
  slug: text("slug").notNull(),
  slugLocked: boolean("slug_locked").notNull().default(false),
  displayName: text("display_name").notNull(),
  phone: text("phone"),
  area: text("area"),
  address: text("address"),
  bio: text("bio"),
  specialties: text("specialties").array().notNull().default([]),
  priceMinPiastres: integer("price_min_piastres"),
  priceMaxPiastres: integer("price_max_piastres"),
  leadDaysMin: integer("lead_days_min"),
  leadDaysMax: integer("lead_days_max"),
  yearsExperience: integer("years_experience"),
  acceptsBulk: boolean("accepts_bulk").notNull().default(false),
  requestLinkEnabled: boolean("request_link_enabled").notNull().default(false),
  hourlyRatePiastres: integer("hourly_rate_piastres"),
  overheadPercent: integer("overhead_percent").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});
