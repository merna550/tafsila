import { describe, expect, it } from "vitest";
import {
  isValidWorkshopSlug,
  publicWorkshopSchema,
  updateWorkshopProfileInputSchema,
  workshopProfileSchema,
  RESERVED_WORKSHOP_SLUGS,
} from "./workshop-profile";

const publicCard = {
  slug: "pro-workshop",
  displayName: "ورشة",
  area: null,
  bio: null,
  specialties: [],
  priceMinPiastres: null,
  priceMaxPiastres: null,
  leadDaysMin: null,
  leadDaysMax: null,
  yearsExperience: null,
  acceptsBulk: false,
  stats: { deliveredPieces: 0, onTimePercent: null, clientsCount: 0 },
  portfolio: [],
};

describe("workshop slug", () => {
  it.each(["abc", "my-workshop-1", "a".repeat(30)])("accepts %s", (slug) => {
    expect(isValidWorkshopSlug(slug)).toBe(true);
  });
  it.each(["ab", "a".repeat(31), "Upper", "has space", "under_score", "عربي", ""])("refuses %s", (slug) => {
    expect(isValidWorkshopSlug(slug)).toBe(false);
  });
  it.each(RESERVED_WORKSHOP_SLUGS)("refuses the reserved word %s", (slug) => {
    expect(isValidWorkshopSlug(slug)).toBe(false);
  });
});

describe("workshop profile schemas", () => {
  it("takes partial changes and refuses out of range values", () => {
    expect(updateWorkshopProfileInputSchema.parse({ overheadPercent: 10 })).toEqual({ overheadPercent: 10 });
    for (const bad of [
      { overheadPercent: 101 },
      { bio: "x".repeat(601) },
      { specialties: Array.from({ length: 9 }, (_, i) => `s${i}`) },
      { priceMinPiastres: -1 },
      { phone: "abc" },
    ]) {
      expect(updateWorkshopProfileInputSchema.safeParse(bad).success).toBe(false);
    }
  });

  it("public card is strict: no phone, address or client data can pass", () => {
    expect(publicWorkshopSchema.safeParse(publicCard).success).toBe(true);
    for (const extra of ["phone", "address", "hourlyRatePiastres", "clients", "requestLinkEnabled"]) {
      expect(publicWorkshopSchema.safeParse({ ...publicCard, [extra]: "x" }).success).toBe(false);
    }
    expect(Object.keys(publicWorkshopSchema.shape)).not.toContain("phone");
    expect(Object.keys(publicWorkshopSchema.shape)).not.toContain("address");
    expect(Object.keys(workshopProfileSchema.shape)).toContain("phone");
  });
});
