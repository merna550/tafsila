import { describe, expect, it } from "vitest";
import { readChartCsv, writeChartCsv } from "./size-chart-csv";

const NAMES = { fields: ["bust", "waist", "underBust"], optional: ["underBust"] };
const CHART = {
  S: { bust: 840, waist: 660 },
  M: { bust: 925, waist: 700 },
};

describe("writeChartCsv and readChartCsv", () => {
  it("writes the header in the given order and one row per measurement in cm", () => {
    const lines = writeChartCsv(CHART, ["M", "S"], NAMES.fields).trimEnd().split("\r\n");
    expect(lines).toEqual(["measurement,M,S", "bust,92.5,84", "waist,70,66", "underBust,,"]);
  });

  it("reads back what it wrote, keeping the header order", () => {
    const read = readChartCsv(writeChartCsv(CHART, ["M", "S"], NAMES.fields), NAMES);
    expect(read.problems).toEqual([]);
    expect(read.sizes).toEqual(["M", "S"]);
    expect(read.values).toEqual(CHART);
  });

  it("accepts a BOM, semicolons and Arabic digits", () => {
    const read = readChartCsv("\uFEFFmeasurement;S\nbust;٨٤٫٥\nwaist;66", NAMES);
    expect(read.problems).toEqual([]);
    expect(read.values).toEqual({ S: { bust: 845, waist: 660 } });
  });

  it("lists problems with their lines", () => {
    const read = readChartCsv("measurement,S,S\nbust,abc,1\nbust,1,1\nshoe,1,1\n", NAMES);
    expect(read.problems).toContainEqual({ kind: "duplicateSize", size: "S" });
    expect(read.problems).toContainEqual({
      kind: "cell",
      line: 2,
      size: "S",
      field: "bust",
      error: "notANumber",
    });
    expect(read.problems).toContainEqual({ kind: "duplicateRow", line: 3, key: "bust" });
    expect(read.problems).toContainEqual({ kind: "unknownRow", line: 4, key: "shoe" });
    expect(read.problems).toContainEqual({ kind: "missingRow", field: "waist" });
  });

  it("reports an empty file, a missing header and no sizes", () => {
    expect(readChartCsv(" \r\n", NAMES).problems).toEqual([{ kind: "empty" }]);
    expect(readChartCsv("name,S\nbust,1", NAMES).problems).toContainEqual({ kind: "header" });
    expect(readChartCsv("measurement\n", NAMES).problems).toContainEqual({ kind: "noSizes" });
  });
});
