import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AddTile, PhotoRemoveButton } from "./tile-buttons";

describe("PhotoRemoveButton", () => {
  it("is a named button of the touch size and keeps the caller's disabled state", () => {
    const out = renderToStaticMarkup(<PhotoRemoveButton label="حذف الصورة 2" disabled />);
    expect(out).toContain('aria-label="حذف الصورة 2"');
    expect(out).toContain('type="button"');
    expect(out).toContain("size-11");
    expect(out).toContain("disabled");
  });
});

describe("AddTile", () => {
  it("shows the plus icon with the text and takes its size from the caller", () => {
    const out = renderToStaticMarkup(<AddTile className="size-28">إضافة</AddTile>);
    expect(out).toContain("border-dashed");
    expect(out).toContain("size-28");
    expect(out).toContain("إضافة");
    expect(out).toContain('aria-hidden="true"');
  });
});
