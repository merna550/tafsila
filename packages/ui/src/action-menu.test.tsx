import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ActionMenu } from "./action-menu";

/**
 * Renders a closed menu to static markup.
 *
 * @returns The HTML.
 */
function html(): string {
  return renderToStaticMarkup(
    <ActionMenu
      label="المزيد من الإجراءات لـ ساتان"
      dir="rtl"
      items={[
        { key: "use", label: "استخدام", onSelect: vi.fn() },
        { key: "hide", label: "إخفاء", onSelect: vi.fn(), tone: "danger" },
      ]}
    />,
  );
}

describe("ActionMenu", () => {
  it("renders a closed trigger with an accessible name that opens a menu", () => {
    const out = html();
    expect(out).toContain('aria-label="المزيد من الإجراءات لـ ساتان"');
    expect(out).toContain('aria-haspopup="menu"');
    expect(out).toContain('aria-expanded="false"');
  });

  it("keeps the entries out of the page until the menu opens", () => {
    expect(html()).not.toContain("استخدام");
  });
});
