import { describe, expect, it } from "vitest";
import {
  fitView,
  freeKeys,
  rowsFromServer,
  signature,
  signedCm,
  stepRow,
  toInputs,
  type DraftRow,
} from "./fit-draft";

describe("fit draft", () => {
  it("steps by 0.5 cm and stops at 20 cm", () => {
    const row: DraftRow = { key: "waist", deltaMm: 0, note: "" };
    expect(stepRow(row, 1).deltaMm).toBe(5);
    expect(stepRow(row, -1).deltaMm).toBe(-5);
    expect(stepRow({ ...row, deltaMm: 200 }, 1).deltaMm).toBe(200);
    expect(stepRow({ ...row, deltaMm: -200 }, -1).deltaMm).toBe(-200);
  });

  it("leaves zero rows out and trims notes", () => {
    const inputs = toInputs([
      { key: "waist", deltaMm: -20, note: "  tight  " },
      { key: "bust", deltaMm: 0, note: "x" },
      { key: "hip", deltaMm: 5, note: " " },
    ]);
    expect(inputs).toEqual([
      { measurementKey: "waist", deltaMm: -20, note: "tight" },
      { measurementKey: "hip", deltaMm: 5, note: null },
    ]);
  });

  it("gives the same signature for server rows and the inputs built from them", () => {
    const rows = rowsFromServer([
      {
        id: "00000000-0000-4000-8000-0000000000f5",
        position: 1,
        measurementKey: "waist",
        deltaMm: -20,
        note: null,
        appliedVersionNo: null,
        createdAt: "2026-12-17T10:00:00.000Z",
      },
    ]);
    expect(signature(toInputs(rows))).toBe(
      signature([{ measurementKey: "waist", deltaMm: -20, note: null }]),
    );
  });

  it("offers only the measurements not used", () => {
    expect(freeKeys([{ key: "waist", deltaMm: 5, note: "" }])).not.toContain("waist");
    expect(freeKeys([])).toContain("waist");
  });

  it("writes signed centimetres", () => {
    expect(signedCm(15)).toBe("+1.5");
    expect(signedCm(-20)).toBe("\u22122.0");
    expect(signedCm(0)).toBe("0.0");
  });
});

describe("fit view", () => {
  const base = { corrections: [], pattern: null, preview: null };
  it("cannot apply without a pattern", () => {
    expect(fitView(base, [{ key: "waist", deltaMm: 5, note: "" }]).canApply).toBe(false);
    expect(fitView(base, []).noPattern).toBe(true);
  });
  it("names the next version and allows apply with a pattern and a change", () => {
    const server = {
      ...base,
      pattern: { designId: "d", versionId: "v", versionNo: 3, measurementsMm: { waist: 700 } },
      preview: { nextVersionNo: 4, changedPieces: [], status: "pass" as const },
    };
    const view = fitView(server, [{ key: "waist", deltaMm: 5, note: "" }]);
    expect(view).toMatchObject({ nextVersionNo: 4, currentVersionNo: 3, canApply: true });
    expect(
      fitView({ ...server, preview: { ...server.preview, status: "invalid" } }, [
        { key: "waist", deltaMm: 5, note: "" },
      ]).canApply,
    ).toBe(false);
  });
});
