import { describe, expect, it } from "vitest";
import { parseCsvRows, stripBom, toCsvLine, withBom } from "./csv";

describe("parseCsvRows", () => {
  it("handles quotes, doubled quotes, a BOM and every kind of line break", () => {
    const rows = parseCsvRows('﻿a,"b,1","say ""hi"""\r\nc,d,e\rf,g,h\n');
    expect(rows).toEqual([
      ["a", "b,1", 'say "hi"'],
      ["c", "d", "e"],
      ["f", "g", "h"],
    ]);
  });

  it("keeps a line break inside quotes and a last row without a final newline", () => {
    expect(parseCsvRows('"a\nb",c\nd,e')).toEqual([
      ["a\nb", "c"],
      ["d", "e"],
    ]);
  });

  it("splits on semicolons when the header has no comma", () => {
    expect(parseCsvRows("measurement;S;M\nbust;84,5;92")).toEqual([
      ["measurement", "S", "M"],
      ["bust", "84,5", "92"],
    ]);
  });
});

describe("toCsvLine, withBom and stripBom", () => {
  it("quotes only the cells that need it", () => {
    expect(toCsvLine(["a", "b,c", 'say "hi"', "x\ny"])).toBe('a,"b,c","say ""hi""","x\ny"');
  });

  it("adds the byte order mark once and removes it again", () => {
    expect(withBom(withBom("عبايات")).charCodeAt(0)).toBe(0xfeff);
    expect(withBom(withBom("a"))).toHaveLength(2);
    expect(stripBom(withBom("a"))).toBe("a");
  });

  it("round-trips a line through the splitter", () => {
    const cells = ["a", "b,c", 'q"', "عبايات المصنع"];
    expect(parseCsvRows(toCsvLine(cells))).toEqual([cells]);
  });
});
