import { REPORT_KINDS } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { ALL_INCLUDED, INCLUDE_KEYS, isMoneyKind } from "./include";

describe("include options", () => {
  it("every switch of every kind is a part the API knows, and every part starts on", () => {
    for (const kind of REPORT_KINDS) {
      for (const key of INCLUDE_KEYS[kind]) expect(ALL_INCLUDED[key]).toBe(true);
    }
  });

  it("only the measurement card is free of the money permission", () => {
    expect(REPORT_KINDS.filter((kind) => !isMoneyKind(kind))).toEqual(["measurement_card"]);
  });
});
