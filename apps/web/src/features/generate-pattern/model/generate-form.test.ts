import { describe, expect, it } from "vitest";
import { defaultPatternOptions, withSeamAllowance } from "@/features/pattern-options";
import { patternHref } from "@/features/pattern-page";
import {
  NO_CHOICES,
  chooseDesign,
  chooseEase,
  chooseSeam,
  effectiveOptions,
  generateRequest,
  resetSeam,
} from "./generate-form";

const loose40 = withSeamAllowance({ ...defaultPatternOptions(), easeProfile: "loose" }, "hem", 40);

describe("generate form", () => {
  it("starts from the saved version of the chosen design", () => {
    const choices = chooseDesign(NO_CHOICES, "d1");
    const options = effectiveOptions(loose40, choices);
    expect(options.easeProfile).toBe("loose");
    expect(options.seamAllowanceMm.hem).toBe(40);
  });

  it("keeps an ease and a seam changed by hand when another design is chosen", () => {
    let choices = chooseDesign(NO_CHOICES, "d1");
    choices = chooseSeam(chooseEase(choices, "fitted"), "hem", 25);
    choices = chooseDesign(choices, "d2");
    const options = effectiveOptions(loose40, choices);
    expect(options.easeProfile).toBe("fitted");
    expect(options.seamAllowanceMm.hem).toBe(25);
    expect(options.seamAllowanceMm.side).toBe(loose40.seamAllowanceMm.side);
  });

  it("resets every seam allowance to the defaults", () => {
    const choices = resetSeam(chooseDesign(NO_CHOICES, "d1"));
    expect(effectiveOptions(loose40, choices).seamAllowanceMm).toEqual(
      defaultPatternOptions().seamAllowanceMm,
    );
  });

  it("builds the exact URL of the pattern page", () => {
    const C = "00000000-0000-4000-8000-000000000001";
    const S = "00000000-0000-4000-8000-000000000002";
    const href = patternHref("d1", generateRequest(C, S, loose40));
    expect(href).toBe(
      `/designs/d1/pattern?clientId=${C}&setId=${S}&ease=loose&seam=side:15,neckline:10,armhole:10,hem:40,other:15`,
    );
  });
});
