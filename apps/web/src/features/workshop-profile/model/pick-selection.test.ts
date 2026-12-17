import { describe, expect, it } from "vitest";
import { targetKey, toAddRequests, toggleKey, type PickTarget } from "./pick-selection";

const ORDER: PickTarget = { kind: "order", orderId: "o1", index: 2 };
const UPLOAD: PickTarget = { kind: "upload", path: "u/portfolio/x.jpg" };

describe("pick selection", () => {
  it("toggles a key and stops at the room left", () => {
    expect(toggleKey([], "a", 2)).toEqual(["a"]);
    expect(toggleKey(["a"], "a", 2)).toEqual([]);
    expect(toggleKey(["a", "b"], "c", 2)).toEqual(["a", "b"]);
  });

  it("builds the requests in the chosen order with the confirmation and trimmed captions", () => {
    const keys = [targetKey(UPLOAD), targetKey(ORDER)];
    expect(toAddRequests([ORDER, UPLOAD], keys, { [targetKey(ORDER)]: "  Hem " })).toEqual([
      { source: "upload", path: "u/portfolio/x.jpg", caption: "", confirmed: true },
      { source: "order", orderId: "o1", photoIndex: 2, caption: "Hem", confirmed: true },
    ]);
  });

  it("skips a key that is not a target", () => {
    expect(toAddRequests([ORDER], ["order:zzz:0"], {})).toEqual([]);
  });
});
