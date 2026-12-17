/** Tests for the fitting rules: apply math, the three-orders hint rule and the changed-pieces comparison. */
import { describe, expect, it } from "vitest";
import { generatePattern } from "@tafsila/engine";
import { seedDress, sizeM } from "@tafsila/test-fixtures";
import fc from "fast-check";
import { applyDeltas, changedPieces, correctionHints } from "./fit-corrections";

const base = sizeM;

describe("applyDeltas", () => {
  it("adds each delta to its measurement and leaves the rest", () => {
    const next = applyDeltas(base, [
      { measurementKey: "waist", deltaMm: -20 },
      { measurementKey: "armLength", deltaMm: 15 },
    ]);
    expect(next.waist).toBe(base.waist - 20);
    expect(next.armLength).toBe(base.armLength + 15);
    expect(next.bust).toBe(base.bust);
    expect(base.waist).toBe(sizeM.waist);
  });

  it("returns the same values for no deltas (property: identity)", () => {
    fc.assert(
      fc.property(fc.constantFrom("waist", "bust", "hip", "armLength"), (key) => {
        expect(applyDeltas(base, [])).toEqual(base);
        expect(applyDeltas(base, [{ measurementKey: key, deltaMm: 5 }])[key]).toBe(base[key] + 5);
      }),
    );
  });

  it("refuses a result outside the plausible range with the field named", () => {
    expect(() => applyDeltas(base, [{ measurementKey: "wrist", deltaMm: -200 }])).toThrow(
      expect.objectContaining({ code: "VALIDATION_FAILED" }) as Error,
    );
  });

  it("refuses an optional measurement the base does not have", () => {
    const without = { ...base, underBust: undefined };
    expect(() => applyDeltas(without, [{ measurementKey: "underBust", deltaMm: 5 }])).toThrow(
      expect.objectContaining({ code: "VALIDATION_FAILED" }) as Error,
    );
  });
});

describe("correctionHints", () => {
  const order = (id: string, delta: number) => ({
    orderId: id,
    deltas: [{ measurementKey: "waist", deltaMm: delta }],
  });

  it("gives no hint with two orders", () => {
    expect(correctionHints([order("a", -20), order("b", -15)], base)).toEqual([]);
  });

  it("gives a hint when three orders agree in direction", () => {
    const [hint] = correctionHints([order("a", -20), order("b", -15), order("c", -20)], base);
    expect(hint).toMatchObject({ measurementKey: "waist", direction: "smaller", deltasMm: [-20, -15, -20] });
    expect(hint?.suggestedMm).toBe(base.waist - 20);
  });

  it("gives no hint when one order went the other way", () => {
    expect(correctionHints([order("a", -20), order("b", 10), order("c", -20)], base)).toEqual([]);
  });

  it("gives no hint when one of the last three left the measurement alone", () => {
    const quiet = { orderId: "q", deltas: [{ measurementKey: "bust", deltaMm: 5 }] };
    expect(correctionHints([order("a", -20), quiet, order("c", -20)], base)).toEqual([]);
  });

  it("ignores orders older than the last three", () => {
    const orders = [order("a", -20), order("b", -20), order("c", -20), order("d", 30)];
    expect(correctionHints(orders, base)).toHaveLength(1);
  });

  it("has no suggested value without a stored set", () => {
    const [hint] = correctionHints([order("a", 10), order("b", 10), order("c", 5)], undefined);
    expect(hint).toMatchObject({ direction: "larger", currentMm: null, suggestedMm: null });
  });
});

describe("changedPieces", () => {
  const spec = seedDress;
  const options = {
    easeProfile: "regular",
    sizeLabel: "M",
    fabricWidthMm: 1400,
    seamAllowance: { defaultsMm: { side: 15, neckline: 10, armhole: 10, hem: 30, other: 15 }, perEdgeMm: {} },
  } as const;

  it("is empty when nothing changed", () => {
    const draft = generatePattern(spec, base, options);
    expect(changedPieces(draft, generatePattern(spec, base, options))).toEqual([]);
  });

  it("lists the pieces a larger waist redraws", () => {
    const before = generatePattern(spec, base, options);
    const after = generatePattern(
      spec,
      applyDeltas(base, [{ measurementKey: "waist", deltaMm: 30 }]),
      options,
    );
    expect(before.pieces.length).toBeGreaterThan(0);
    expect(changedPieces(before, after).length).toBeGreaterThan(0);
  });
});
