import { describe, expect, it } from "vitest";
import { cleanName } from "./names";

describe("cleanName", () => {
  it.each<[string | undefined, string | undefined]>([
    [undefined, undefined],
    ["", undefined],
    [" \u0000\u202E\uD800 ", undefined],
    ["  أمام \n\t البلوزة ", "أمام البلوزة"],
    ["fro\u202Etac\u2066.exe\u200F", "frotac.exe"],
    ["a\uD83Db", "a b"],
    ["\u200B\u00AD\u2060", undefined],
    ["\u200D\u200C", undefined],
    ["\u3164\u115F\uFFA0\u2800", undefined],
    ["آستين\u200Cها", "آستين\u200Cها"],
    ["ثوب 👗", "ثوب 👗"],
    ["<script>alert(1)</script>", "<script>alert(1)</script>"],
  ])("%j becomes %j", (text, name) => {
    expect(cleanName(text)).toBe(name);
  });

  it("keeps 60 whole characters and does not read an endless text", () => {
    expect(cleanName("👗".repeat(100))).toBe("👗".repeat(60));
    expect(cleanName(" ".repeat(2_000_000) + "x")).toBeUndefined();
  });
});
