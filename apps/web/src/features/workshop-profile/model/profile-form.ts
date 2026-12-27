/** Form model of the profile screen: the stored profile as text fields, checks, and the changes to send. Pure functions. */
import type { UpdateWorkshopProfileInput, WorkshopProfile } from "@tafsila/schemas";

/** Piastres in one pound. */
const PIASTRES = 100;
/** Most specialties a profile holds (matches the API). */
export const MAX_SPECIALTIES = 8;

/** The fields as the person edits them: numbers are text so an empty field stays empty. */
export interface ProfileValues {
  readonly displayName: string;
  readonly bio: string;
  readonly area: string;
  readonly specialties: readonly string[];
  readonly priceMin: string;
  readonly priceMax: string;
  readonly leadMin: string;
  readonly leadMax: string;
  readonly years: string;
  readonly acceptsBulk: boolean;
  readonly requestLinkEnabled: boolean;
  readonly slug: string;
}

/** A field a check can refuse. */
export type ProfileField =
  "displayName" | "priceMin" | "priceMax" | "leadMin" | "leadMax" | "years" | "slug" | "bio";

/** Why a field is refused (the screen maps each to a message). */
export type ProfileProblem = "required" | "number" | "range" | "slug";

/**
 * Turns a stored number into field text.
 *
 * @param value - Stored number or null.
 * @returns The text ("" for null).
 */
function text(value: number | null): string {
  return value === null ? "" : String(value);
}

/**
 * Builds the form values from the stored profile.
 *
 * @param profile - The profile.
 * @returns The values (prices in pounds).
 */
export function toValues(profile: WorkshopProfile): ProfileValues {
  return {
    displayName: profile.displayName,
    bio: profile.bio ?? "",
    area: profile.area ?? "",
    specialties: profile.specialties,
    priceMin: text(profile.priceMinPiastres === null ? null : profile.priceMinPiastres / PIASTRES),
    priceMax: text(profile.priceMaxPiastres === null ? null : profile.priceMaxPiastres / PIASTRES),
    leadMin: text(profile.leadDaysMin),
    leadMax: text(profile.leadDaysMax),
    years: text(profile.yearsExperience),
    acceptsBulk: profile.acceptsBulk,
    requestLinkEnabled: profile.requestLinkEnabled,
    slug: profile.slug,
  };
}

/**
 * Reads a whole non-negative number from field text.
 *
 * @param value - Field text.
 * @returns The number, null for an empty field, or NaN for text that is not a whole number.
 */
function whole(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  return /^\d{1,9}$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

/** Number fields of the form with the name the problems use. */
const NUMBER_FIELDS = ["priceMin", "priceMax", "leadMin", "leadMax", "years"] as const;

/**
 * Tells whether a first value is above a second one (both empty or valid numbers).
 *
 * @param first - Field text of the minimum.
 * @param second - Field text of the maximum.
 * @returns True when the range is reversed.
 */
function reversed(first: string, second: string): boolean {
  const [low, high] = [whole(first), whole(second)];
  return low !== null && high !== null && low > high;
}

/**
 * Checks the values, in the order the fields appear.
 *
 * @param values - Form values.
 * @returns The refused fields with a reason (empty when the form is fine).
 */
export function validateProfile(values: ProfileValues): Partial<Record<ProfileField, ProfileProblem>> {
  const problems: Partial<Record<ProfileField, ProfileProblem>> = {};
  if (values.displayName.trim() === "") problems.displayName = "required";
  for (const field of NUMBER_FIELDS) if (Number.isNaN(whole(values[field]))) problems[field] = "number";
  if (!problems.priceMax && reversed(values.priceMin, values.priceMax)) problems.priceMax = "range";
  if (!problems.leadMax && reversed(values.leadMin, values.leadMax)) problems.leadMax = "range";
  if (!/^[a-z0-9-]{3,30}$/.test(values.slug)) problems.slug = "slug";
  return problems;
}

/**
 * Reads pounds from field text as piastres.
 *
 * @param value - Field text.
 * @returns Piastres, or null for an empty field.
 */
function pounds(value: string): number | null {
  const amount = whole(value);
  return amount === null ? null : amount * PIASTRES;
}

/**
 * Builds the changes to send: every field of the form (the API keeps what it is not sent).
 *
 * @param values - Valid form values.
 * @returns The update body.
 */
export function toPatch(values: ProfileValues): UpdateWorkshopProfileInput {
  return {
    displayName: values.displayName.trim(),
    bio: values.bio.trim() === "" ? null : values.bio.trim(),
    area: values.area.trim() === "" ? null : values.area.trim(),
    specialties: [...values.specialties],
    priceMinPiastres: pounds(values.priceMin),
    priceMaxPiastres: pounds(values.priceMax),
    leadDaysMin: whole(values.leadMin),
    leadDaysMax: whole(values.leadMax),
    yearsExperience: whole(values.years),
    acceptsBulk: values.acceptsBulk,
    requestLinkEnabled: values.requestLinkEnabled,
    slug: values.slug,
  };
}

/**
 * Adds a specialty when it is new, not empty and there is room; removes it when it is already there.
 *
 * @param list - Current specialties.
 * @param name - The chip pressed or typed.
 * @returns The new list.
 */
export function toggleSpecialty(list: readonly string[], name: string): readonly string[] {
  const clean = name.trim();
  if (clean === "") return list;
  if (list.includes(clean)) return list.filter((item) => item !== clean);
  return list.length >= MAX_SPECIALTIES ? list : [...list, clean];
}

/**
 * Tells why a typed specialty cannot be added.
 *
 * @param list - The chosen specialties.
 * @param draft - The typed text.
 * @returns "empty" for blank text, "duplicate" for one already chosen, otherwise undefined.
 */
export function specialtyProblem(list: readonly string[], draft: string): "empty" | "duplicate" | undefined {
  const clean = draft.trim();
  if (clean === "") return "empty";
  return list.includes(clean) ? "duplicate" : undefined;
}

/**
 * Tells whether the form differs from the stored profile.
 *
 * @param values - Form values.
 * @param profile - Stored profile.
 * @returns True when there is something to save.
 */
export function isDirty(values: ProfileValues, profile: WorkshopProfile): boolean {
  return JSON.stringify(values) !== JSON.stringify(toValues(profile));
}
