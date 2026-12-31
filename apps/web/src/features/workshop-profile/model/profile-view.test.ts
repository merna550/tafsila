import type { WorkshopProfile } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { formatLead, formatPrice } from "./profile-view";

const base: Record<"priceMinPiastres" | "priceMaxPiastres" | "leadDaysMin" | "leadDaysMax", number | null> = {
  priceMinPiastres: null,
  priceMaxPiastres: null,
  leadDaysMin: null,
  leadDaysMax: null,
};
const as = (patch: Partial<typeof base>): WorkshopProfile => ({ ...base, ...patch }) as WorkshopProfile;
const fmt = (n: number): string => String(n);

describe("profile view formatting", () => {
  it("shows a price range in pounds", () => {
    expect(formatPrice(as({ priceMinPiastres: 35000, priceMaxPiastres: 450000 }), fmt, "EGP")).toBe(
      "350 – 4500 EGP",
    );
  });
  it("shows one value when only one end or both ends are equal", () => {
    expect(formatLead(as({ leadDaysMin: 7 }), fmt, "d")).toBe("7 d");
    expect(formatLead(as({ leadDaysMin: 7, leadDaysMax: 7 }), fmt, "d")).toBe("7 d");
  });
  it("gives null when nothing is set", () => {
    expect(formatPrice(as({}), fmt, "EGP")).toBeNull();
    expect(formatLead(as({}), fmt, "d")).toBeNull();
  });
});
