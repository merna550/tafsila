import { describe, expect, it } from "vitest";
import { nextSort, sortRows } from "./use-table-sort";

describe("sortRows", () => {
  const identity = (value: number | null): number | null => value;

  it("sorts ascending with null last", () => {
    expect(sortRows([120, null, 1800, 250], identity, "asc", "en")).toEqual([120, 250, 1800, null]);
  });

  it("sorts descending with null still last", () => {
    expect(sortRows([120, null, 1800, 250], identity, "desc", "en")).toEqual([1800, 250, 120, null]);
  });

  it("keeps the original order of equal values in both directions", () => {
    const rows = [
      { id: "a", n: 1 },
      { id: "b", n: 1 },
      { id: "c", n: 0 },
    ];
    expect(sortRows(rows, (row) => row.n, "asc", "en").map((row) => row.id)).toEqual(["c", "a", "b"]);
    expect(sortRows(rows, (row) => row.n, "desc", "en").map((row) => row.id)).toEqual(["a", "b", "c"]);
  });

  it("orders Arabic names with the Arabic collator", () => {
    const names = ["سلمى", "أمل", "هدى"];
    expect(sortRows(names, (name) => name, "asc", "ar")).toEqual(["أمل", "سلمى", "هدى"]);
  });

  it("does not change the input", () => {
    const input = [3, 1, 2];
    sortRows(input, identity, "asc", "en");
    expect(input).toEqual([3, 1, 2]);
  });
});

describe("nextSort", () => {
  it("cycles ascending, descending, original order", () => {
    const first = nextSort({ columnId: null, direction: "asc" }, "a");
    expect(first).toEqual({ columnId: "a", direction: "asc" });
    const second = nextSort(first, "a");
    expect(second).toEqual({ columnId: "a", direction: "desc" });
    expect(nextSort(second, "a")).toEqual({ columnId: null, direction: "asc" });
  });

  it("starts ascending on another column", () => {
    expect(nextSort({ columnId: "a", direction: "desc" }, "b")).toEqual({ columnId: "b", direction: "asc" });
  });
});
