/** Workshop profile contract for /api/workshop/profile and /api/public/workshops/{slug} (SRS FR-WS-16, FR-WS-18). */
import { z } from "zod";
import { MAX_PORTFOLIO_CAPTION } from "./portfolio";

/** Largest price accepted, in piastres (10 million EGP): a typo guard, not a business limit. */
const MAX_PIASTRES = 1_000_000_000;
/** Largest hourly rate accepted, in piastres (10 000 EGP). */
const MAX_HOURLY_PIASTRES = 1_000_000;
/** Longest bio, name, area, address, specialty and phone accepted. */
const MAX_BIO = 600;
export const MAX_WORKSHOP_NAME = 80;
/** Longest slug text the API reads before checking its rules (a path parameter guard). */
export const MAX_SLUG_INPUT = 60;
const MAX_NAME = MAX_WORKSHOP_NAME;
const MAX_ADDRESS = 200;
const MAX_SPECIALTY = 40;
const MAX_SPECIALTIES = 8;
const MAX_LEAD_DAYS = 365;
const MAX_YEARS = 80;

/** Words a workshop cannot use as its link, because they are or may become routes of the app (ADR-431). */
export const RESERVED_WORKSHOP_SLUGS = [
  "admin",
  "api",
  "app",
  "login",
  "signup",
  "settings",
  "workshop",
  "requests",
  "orders",
  "clients",
  "www",
] as const;

/** Shape of a valid slug: 3 to 30 characters of lower case letters, digits and hyphens. */
const SLUG_PATTERN = /^[a-z0-9-]{3,30}$/;

/**
 * Says whether a text can be a workshop slug: the right shape and not a reserved word.
 *
 * @param slug - Candidate link name.
 * @returns True when the slug is allowed.
 */
export function isValidWorkshopSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug) && !(RESERVED_WORKSHOP_SLUGS as readonly string[]).includes(slug);
}

/** A piastre amount: a whole number from zero. */
const piastres = z.number().int().min(0).max(MAX_PIASTRES);
/** A lead time in days. */
const days = z.number().int().min(0).max(MAX_LEAD_DAYS);

/** Stats of a workshop, computed from its own orders, history and clients; never stored and never edited. */
export const workshopStatsSchema = z.object({
  deliveredPieces: z.number().int().min(0).meta({ example: 12 }),
  onTimePercent: z.number().int().min(0).max(100).nullable().meta({ example: 92 }),
  clientsCount: z.number().int().min(0).meta({ example: 25 }),
});

/** Parsed stats. */
export type WorkshopStats = z.infer<typeof workshopStatsSchema>;

/** The fields every profile view shares (the public card shows all of these). */
const sharedFields = {
  slug: z.string().meta({ example: "pro-workshop" }),
  displayName: z.string().min(1).max(MAX_NAME).meta({ example: "ورشة الأناقة" }),
  area: z.string().max(MAX_NAME).nullable().meta({ example: "Nasr City" }),
  bio: z.string().max(MAX_BIO).nullable().meta({ example: "عبايات وفساتين سهرة بالمقاس" }),
  specialties: z
    .array(z.string().min(1).max(MAX_SPECIALTY))
    .max(MAX_SPECIALTIES)
    .meta({ example: ["عبايات"] }),
  priceMinPiastres: piastres.nullable().meta({ example: 50000 }),
  priceMaxPiastres: piastres.nullable().meta({ example: 400000 }),
  leadDaysMin: days.nullable().meta({ example: 7 }),
  leadDaysMax: days.nullable().meta({ example: 21 }),
  yearsExperience: z.number().int().min(0).max(MAX_YEARS).nullable().meta({ example: 8 }),
  acceptsBulk: z.boolean(),
};

/** The workshop's own profile: the public fields plus contact, settings and the link switch. */
export const workshopProfileSchema = z.object({
  ...sharedFields,
  phone: z.string().nullable().meta({ example: "+201000000002" }),
  address: z.string().nullable().meta({ example: "12 Makram Ebeid, Nasr City" }),
  requestLinkEnabled: z.boolean(),
  slugLocked: z
    .boolean()
    .meta({ description: "True once the request link has been on: the slug can no longer change" }),
  hourlyRatePiastres: z.number().int().min(0).max(MAX_HOURLY_PIASTRES).nullable().meta({ example: 15000 }),
  overheadPercent: z.number().int().min(0).max(100).meta({ example: 10 }),
});

/** Parsed profile. */
export type WorkshopProfile = z.infer<typeof workshopProfileSchema>;

/** Changes to the profile: the fields sent change, the others stay. The slug is checked by the service (clear error codes). */
export const updateWorkshopProfileInputSchema = z
  .object({
    slug: z.string().max(MAX_SLUG_INPUT).meta({ example: "my-workshop" }),
    displayName: sharedFields.displayName,
    phone: z
      .string()
      .regex(/^\+?[0-9 ]{7,20}$/)
      .nullable()
      .meta({ example: "+201000000002" }),
    area: z.string().min(1).max(MAX_NAME).nullable().meta({ example: "Nasr City" }),
    address: z.string().min(1).max(MAX_ADDRESS).nullable().meta({ example: "12 Makram Ebeid, Nasr City" }),
    bio: sharedFields.bio,
    specialties: sharedFields.specialties,
    priceMinPiastres: sharedFields.priceMinPiastres,
    priceMaxPiastres: sharedFields.priceMaxPiastres,
    leadDaysMin: sharedFields.leadDaysMin,
    leadDaysMax: sharedFields.leadDaysMax,
    yearsExperience: sharedFields.yearsExperience,
    acceptsBulk: sharedFields.acceptsBulk,
    requestLinkEnabled: z.boolean(),
    hourlyRatePiastres: workshopProfileSchema.shape.hourlyRatePiastres,
    overheadPercent: workshopProfileSchema.shape.overheadPercent,
  })
  .partial();

/** Parsed profile changes. */
export type UpdateWorkshopProfileInput = z.infer<typeof updateWorkshopProfileInputSchema>;

/**
 * The public card of a workshop with its request link on. Strict on purpose: it never carries a phone, an address,
 * pricing settings or anything about a client (a test feeds it a full profile and expects it to refuse).
 */
export const publicWorkshopSchema = z
  .object({
    ...sharedFields,
    stats: workshopStatsSchema,
    portfolio: z
      .array(
        z.object({ id: z.uuid(), url: z.url(), caption: z.string().max(MAX_PORTFOLIO_CAPTION) }).strict(),
      )
      .meta({
        description:
          "Portfolio items: a signed photo URL (5 minutes) and a caption, never an order or a client",
      }),
  })
  .strict();

/** Parsed public card. */
export type PublicWorkshop = z.infer<typeof publicWorkshopSchema>;
