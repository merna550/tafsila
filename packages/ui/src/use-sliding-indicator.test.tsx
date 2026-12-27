import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SegmentedControl } from "./segmented-control";
import { Tabs } from "./tabs";
import { indicatorStyle, measureIndicator } from "./use-sliding-indicator";

const items = [
  { value: "a", label: "A", content: "pa" },
  { value: "b", label: "B", content: "pb" },
];

describe("measureIndicator", () => {
  it("measures from the left edge in LTR", () => {
    const box = measureIndicator({ left: 0, right: 300 }, { left: 100, right: 200, width: 100 }, false);
    expect(box).toEqual({ offset: 100, width: 100, ready: true });
  });

  it("measures from the right edge in RTL (negative offset)", () => {
    const box = measureIndicator({ left: 0, right: 300 }, { left: 100, right: 200, width: 100 }, true);
    expect(box.offset).toBe(-100);
  });
});

describe("indicatorStyle", () => {
  it("moves with transform only and skips the transition before the first measurement", () => {
    expect(indicatorStyle({ offset: 0, width: 0, ready: false })).toEqual({
      transform: "translateX(0px)",
      width: 0,
      transition: "none",
    });
    expect(indicatorStyle({ offset: 50, width: 80, ready: true })).toEqual({
      transform: "translateX(50px)",
      width: 80,
    });
  });
});

describe("indicator markup", () => {
  it("Tabs renders exactly one aria-hidden indicator, positioned with inline-start", () => {
    const html = renderToStaticMarkup(<Tabs label="t" items={items} dir="rtl" />);
    expect(html.match(/data-indicator/g)).toHaveLength(1);
    expect(html).toMatch(/aria-hidden="true"[^>]*data-indicator/);
    expect(html).toContain("start-0");
    expect(html).not.toContain("left-");
  });

  it("SegmentedControl renders exactly one aria-hidden indicator", () => {
    const html = renderToStaticMarkup(
      <SegmentedControl
        label="f"
        value="a"
        onChange={() => undefined}
        options={[{ value: "a", label: "A" }]}
      />,
    );
    expect(html.match(/data-indicator/g)).toHaveLength(1);
    expect(html).toMatch(/aria-hidden="true"[^>]*data-indicator/);
  });
});
