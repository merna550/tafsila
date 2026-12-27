import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Combobox } from "./combobox";

const OPTIONS = [
  { value: "1", label: "ساتان · كحلي", detail: "متبقي 3 م" },
  { value: "2", label: "كريب · أسود" },
];

/**
 * Renders a closed combobox to static markup.
 *
 * @param dir - Reading direction.
 * @returns The HTML.
 */
function html(dir: "rtl" | "ltr" = "rtl"): string {
  return renderToStaticMarkup(
    <Combobox
      id="f"
      dir={dir}
      value="سات"
      onValueChange={vi.fn()}
      options={OPTIONS}
      onSelectOption={vi.fn()}
      listLabel="الأقمشة"
      action={{ label: "أضيفي إلى المخزن", onSelect: vi.fn() }}
    />,
  );
}

describe("Combobox", () => {
  it("is a combobox input that starts closed and keeps the typed text", () => {
    const out = html();
    expect(out).toContain('role="combobox"');
    expect(out).toContain('aria-expanded="false"');
    expect(out).toContain('aria-autocomplete="list"');
    expect(out).toContain('value="سات"');
    expect(out).not.toContain('role="listbox"');
  });

  it("points aria-controls at the list it opens", () => {
    expect(/aria-controls="([^"]+)"/.exec(html())?.[1]).toBeTruthy();
  });

  it("carries the page direction, so the list follows the reading side", () => {
    expect(html("rtl")).toContain('dir="rtl"');
    expect(html("ltr")).toContain('dir="ltr"');
  });

  it("uses the shared field look and a touch height", () => {
    expect(html()).toContain("min-h-11");
    expect(html()).toContain("border-border");
  });
});
