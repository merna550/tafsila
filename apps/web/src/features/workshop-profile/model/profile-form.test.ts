import type { WorkshopProfile } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import {
  isDirty,
  toPatch,
  toValues,
  specialtyProblem,
  toggleSpecialty,
  validateProfile,
} from "./profile-form";

const PROFILE: WorkshopProfile = {
  slug: "my-shop",
  displayName: "Atelier",
  area: null,
  bio: "Bio",
  specialties: ["Abayas"],
  priceMinPiastres: 150000,
  priceMaxPiastres: 1500000,
  leadDaysMin: 10,
  leadDaysMax: 21,
  yearsExperience: 12,
  acceptsBulk: true,
  phone: null,
  address: null,
  requestLinkEnabled: false,
  slugLocked: false,
  hourlyRatePiastres: null,
  overheadPercent: 0,
};

describe("profile form", () => {
  it("shows prices in pounds and sends them back in piastres", () => {
    const values = toValues(PROFILE);
    expect(values.priceMin).toBe("1500");
    expect(toPatch(values)).toMatchObject({
      priceMinPiastres: 150000,
      priceMaxPiastres: 1500000,
      area: null,
    });
  });

  it("is not dirty until a field changes", () => {
    const values = toValues(PROFILE);
    expect(isDirty(values, PROFILE)).toBe(false);
    expect(isDirty({ ...values, bio: "New" }, PROFILE)).toBe(true);
  });

  it("refuses an empty name, a text number, a reversed range and a bad slug", () => {
    const values = {
      ...toValues(PROFILE),
      displayName: " ",
      years: "x",
      priceMin: "900",
      priceMax: "100",
      slug: "A",
    };
    expect(validateProfile(values)).toEqual({
      displayName: "required",
      years: "number",
      priceMax: "range",
      slug: "slug",
    });
    expect(validateProfile(toValues(PROFILE))).toEqual({});
  });

  it("toggles a specialty, ignores an empty one and stops at eight", () => {
    expect(toggleSpecialty(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleSpecialty(["a", "b"], "a")).toEqual(["b"]);
    expect(toggleSpecialty(["a"], "  ")).toEqual(["a"]);
    const full = ["1", "2", "3", "4", "5", "6", "7", "8"];
    expect(toggleSpecialty(full, "9")).toEqual(full);
  });
});

describe("specialtyProblem", () => {
  it("names why a typed specialty cannot be added", () => {
    expect(specialtyProblem(["a"], "  ")).toBe("empty");
    expect(specialtyProblem(["a"], " a ")).toBe("duplicate");
    expect(specialtyProblem(["a"], "b")).toBeUndefined();
  });
});
