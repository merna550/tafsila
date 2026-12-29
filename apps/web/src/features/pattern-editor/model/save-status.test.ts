import { describe, expect, it } from "vitest";
import { clientApiError } from "@/shared/api";
import { saveStatusOf } from "./save-status";

describe("saveStatusOf", () => {
  it("says saving from the first edit on, so the badge does not change twice", () => {
    expect(saveStatusOf({ status: "pending" }, false)).toBe("saving");
    expect(saveStatusOf({ status: "saving" }, false)).toBe("saving");
    expect(saveStatusOf({ status: "saved" }, false)).toBe("saved");
  });

  it("names a refused save", () => {
    expect(saveStatusOf({ status: "failed", error: clientApiError("unknown") }, false)).toBe("failed");
  });

  it("shows a conflict that a version action met while nothing was unsaved", () => {
    expect(saveStatusOf({ status: "saved" }, true)).toBe("conflict");
  });
});
