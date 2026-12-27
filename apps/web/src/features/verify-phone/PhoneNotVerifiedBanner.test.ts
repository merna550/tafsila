import { describe, expect, it, vi } from "vitest";

// The banner imports the Next-bound i18n helpers; only the exported link target is under test.
vi.mock("@/shared/i18n", () => ({ Link: () => null }));

describe("PhoneNotVerifiedBanner", () => {
  it("brings the user back to the start page after verifying", async () => {
    const { VERIFY_HREF } = await import("./PhoneNotVerifiedBanner");
    expect(VERIFY_HREF).toBe("/verify?next=%2Fhome");
  });
});
