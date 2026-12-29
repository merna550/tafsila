import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MenuButton } from "./menu-button";

describe("MenuButton", () => {
  const out = renderToStaticMarkup(
    <MenuButton label="تعديل" dir="rtl" items={[{ key: "undo", label: "تراجع", onSelect: vi.fn() }]} />,
  );

  it("renders the word as a closed trigger that opens a menu", () => {
    expect(out).toContain(">تعديل</button>");
    expect(out).toContain('aria-haspopup="menu"');
    expect(out).toContain('aria-expanded="false"');
    expect(out).toContain("min-h-11");
  });

  it("keeps the entries out of the page until the menu opens", () => {
    expect(out).not.toContain("تراجع");
  });
});
