/** The A4 PDF builder takes a pattern that went through the editor's document, unchanged (issue #548, FR-EDIT-05). */
import { buildPatternScene } from "@tafsila/engine";
import { fromPatternResult, toPatternResult } from "@tafsila/pattern-document/adapter";
import { describe, expect, it } from "vitest";
import { buildA4Pdf } from "./a4-pdf";
import { markedRects } from "./test-support/read-pdf";
import { seedMeta, seedResult, testFonts } from "./test-support/seed-pdf";

describe("buildA4Pdf on a pattern document", () => {
  it("prints the seed dress with a 100 mm test square", async () => {
    const result = toPatternResult(fromPatternResult(seedResult, { title: "Seed dress" }));
    const out = await buildA4Pdf(result, buildPatternScene(result), seedMeta, { fonts: testFonts });
    const [square] = await markedRects(out.bytes, "TestSquare", 0);
    expect(out.tileCount).toBeGreaterThan(0);
    expect(square!.width).toBeCloseTo(283.46, 2);
  });
});
