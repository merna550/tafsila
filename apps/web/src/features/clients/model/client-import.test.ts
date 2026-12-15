import { describe, expect, it } from "vitest";
import { rowsFromContacts, rowsFromCsv, sendable } from "./client-import";

describe("rowsFromCsv", () => {
  it("reads a header with a BOM", () => {
    const { rows } = rowsFromCsv("﻿name,phone\nمنى,010 1234 5678\n");
    expect(rows).toEqual([{ name: "منى", phone: "010 1234 5678" }]);
  });

  it("finds Arabic headers in any order, with an area", () => {
    const { rows } = rowsFromCsv("الموبايل,المنطقة,الاسم\n01012345678,المعادي,سلمى");
    expect(rows).toEqual([{ name: "سلمى", phone: "01012345678", area: "المعادي" }]);
  });

  it("uses column 1 as name and 2 as phone without a header", () => {
    const { rows } = rowsFromCsv("منى,01012345678\nهبة,01112345678\n");
    expect(rows.map((r) => r.name)).toEqual(["منى", "هبة"]);
  });

  it("handles a quoted name with a comma, the semicolon delimiter and blank lines", () => {
    expect(rowsFromCsv('"Mona, A",01012345678').rows[0]?.name).toBe("Mona, A");
    expect(rowsFromCsv("name;phone\nMona;01012345678\n\n\n").rows).toHaveLength(1);
  });

  it("keeps a row without a phone (shown invalid) and uses the phone as name when the name is empty", () => {
    const { rows } = rowsFromCsv("name,phone\nمنى,\n,01012345678");
    expect(rows).toEqual([
      { name: "منى", phone: "" },
      { name: "01012345678", phone: "01012345678" },
    ]);
  });

  it("flags more than 500 rows and keeps the first 500", () => {
    const text = Array.from({ length: 501 }, (_, i) => `n${i},0101234${String(i).padStart(4, "0")}`).join(
      "\n",
    );
    const result = rowsFromCsv(text);
    expect(result.tooMany).toBe(true);
    expect(result.rows).toHaveLength(500);
    expect(rowsFromCsv("a,01012345678").tooMany).toBe(false);
  });
});

describe("rowsFromContacts", () => {
  it("takes the first number the API accepts, else the first number", () => {
    const { rows } = rowsFromContacts([
      { name: ["منى"], tel: ["02 2345 6789", "+20 10 1234 5678"] },
      { name: ["هبة"], tel: ["123"] },
      { name: [], tel: ["01112345678"] },
      { name: ["بلا رقم"] },
    ]);
    expect(rows).toEqual([
      { name: "منى", phone: "+20 10 1234 5678" },
      { name: "هبة", phone: "123" },
      { name: "01112345678", phone: "01112345678" },
    ]);
  });
});

describe("sendable", () => {
  it("leaves out rows without a phone and keeps their positions", () => {
    const result = sendable([
      { name: "a", phone: "" },
      { name: "b", phone: "010", area: "x" },
    ]);
    expect(result.positions).toEqual([1]);
    expect(result.rows).toEqual([{ name: "b", phone: "010", area: "x" }]);
  });
});
