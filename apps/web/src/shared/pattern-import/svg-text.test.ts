import { IMPORT_FILE_LIMITS } from "@tafsila/pattern-document";
import { describe, expect, it, vi } from "vitest";
import { readSvgText } from "./svg-text";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg"/>';
const PUBLIC =
  '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">';
const read = (...parts: BlobPart[]) => readSvgText(new Blob(parts));
const utf16 = (text: string): Uint8Array<ArrayBuffer> =>
  new Uint8Array(Uint16Array.from(text, (c) => c.charCodeAt(0)).buffer);

describe("readSvgText", () => {
  it.each([
    SVG,
    `\uFEFF<?xml version="1.0"?>\n${PUBLIC}${SVG}`,
    `<!DOCTYPE svg>${SVG}`,
    `<!DOCTYPE svg SYSTEM 'a.dtd' >${SVG}`,
  ])("takes %s", async (text) => {
    await expect(read(text)).resolves.toBe(text.replace("\uFEFF", ""));
  });

  it.each<[string, string, BlobPart]>([
    ["a compressed file", "IMPORT_COMPRESSED", new Uint8Array([0x1f, 0x8b, 8, 0])],
    ["another encoding", "IMPORT_NOT_SVG", new Uint8Array([0x3c, 0xff, 0xfe])],
    ["UTF-16 with its mark", "IMPORT_NOT_SVG", utf16(`\uFEFF<!DOCTYPE svg [<!ENTITY a "b">]>${SVG}`)],
    ["UTF-16 that is also valid UTF-8", "IMPORT_NOT_SVG", utf16(`<!DOCTYPE svg [<!ENTITY a "b">]>${SVG}`)],
    ["an entity", "IMPORT_HAS_ENTITIES", `<!DOCTYPE svg [<!ENTITY a "b">]>${SVG}`],
    [
      "an outside entity",
      "IMPORT_HAS_ENTITIES",
      `<!DOCTYPE svg [<!ENTITY a SYSTEM "file:///etc/passwd">]>${SVG}`,
    ],
    [
      "a parameter entity in small letters",
      "IMPORT_HAS_ENTITIES",
      `<!doctype svg [<!entity % a "b">]>${SVG}`,
    ],
    [
      "attributes from a declaration",
      "IMPORT_HAS_ENTITIES",
      `<!DOCTYPE svg [<!ATTLIST svg onload CDATA "x">]>${SVG}`,
    ],
    ["an empty internal type", "IMPORT_HAS_ENTITIES", `<!DOCTYPE svg []>${SVG}`],
    ["a bracket behind a quoted `>`", "IMPORT_HAS_ENTITIES", `<!DOCTYPE svg SYSTEM ">" [%a;]>${SVG}`],
    ["a bracket behind much space", "IMPORT_HAS_ENTITIES", `<!DOCTYPE svg${" ".repeat(1000)}[%a;]>${SVG}`],
    ["two document types", "IMPORT_HAS_ENTITIES", `${PUBLIC}<!DOCTYPE svg [%a;]>${SVG}`],
    ["the type of a web page", "IMPORT_HAS_ENTITIES", "<!DOCTYPE html><html></html>"],
  ])("refuses %s", async (_, code, part) => {
    await expect(read(part)).rejects.toMatchObject({ name: "ImportError", code, message: code });
  });

  it("looks at the size before it reads, and takes exactly the limit", async () => {
    const arrayBuffer = vi.fn(() => Promise.resolve(new ArrayBuffer(0)));
    await expect(readSvgText({ size: IMPORT_FILE_LIMITS.bytes + 1, arrayBuffer })).rejects.toMatchObject({
      code: "IMPORT_TOO_LARGE",
    });
    expect(arrayBuffer).not.toHaveBeenCalled();
    await expect(read(SVG, " ".repeat(IMPORT_FILE_LIMITS.bytes - SVG.length))).resolves.toContain(SVG);
  });

  it("counts the tags, and takes exactly the limit", async () => {
    await expect(read("<".repeat(IMPORT_FILE_LIMITS.tags))).resolves.toHaveLength(IMPORT_FILE_LIMITS.tags);
    await expect(read("<".repeat(IMPORT_FILE_LIMITS.tags + 1))).rejects.toMatchObject({
      code: "IMPORT_TOO_COMPLEX",
    });
  });
});
