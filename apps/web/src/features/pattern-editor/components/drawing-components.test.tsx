import { squareDocument } from "@tafsila/test-fixtures";
import { ToastProvider } from "@tafsila/ui";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES, renderWithIntl } from "@/shared/i18n/testing";
import { emptySketch } from "../model/sketch";
import type { DrawTool } from "../model/types";
import { DrawBar } from "./DrawBar";
import { LayerPanel } from "./LayerPanel";
import { NextPointFields } from "./NextPointFields";

vi.mock("@/shared/i18n", () => ({ DIRECTION: { ar: "rtl", en: "ltr" } }));

const en = MESSAGES.en.patternEditor;
const noop = (): void => undefined;
const render = (element: ReactElement, locale: "ar" | "en" = "en"): string =>
  renderWithIntl(
    <ToastProvider closeLabel="Close" regionLabel="Notices" dir="ltr">
      {element}
    </ToastProvider>,
    locale,
  );

describe("DrawBar", () => {
  const bar = (tool: DrawTool): string =>
    render(
      <DrawBar
        tool={tool}
        hasPoints
        isAutoClose
        isSnapOn
        isAngleStepOn={false}
        toggle={noop}
        onFinish={noop}
        onBack={noop}
        onLeave={noop}
      />,
    );

  it("has the switches and buttons that count for the tool", () => {
    expect(bar("polygon")).toContain(en.draw.autoClose);
    expect(bar("polygon")).toContain("draw-finish");
    const rectangle = bar("rectangle");
    expect(rectangle).not.toContain(en.draw.autoClose);
    expect(rectangle).not.toContain("draw-finish");
    expect(rectangle).toContain(en.draw.shapeHint);
  });
});

describe("NextPointFields", () => {
  it("asks for a place first, then for a length and an angle", () => {
    const sketch = emptySketch("polygon");
    expect(render(<NextPointFields sketch={sketch} onAdd={noop} />)).toContain("next-x");
    const next = render(
      <NextPointFields sketch={{ ...sketch, points: [{ at: { x: 0, y: 0 } }] }} onAdd={noop} />,
    );
    expect(next).toContain("next-length");
    expect(next).toContain("next-angle");
  });
});

describe("LayerPanel", () => {
  const view = {
    hiddenLines: new Set<never>(),
    toggleLine: noop,
    areGuidesOn: true,
    areGuidesLocked: false,
    toggle: noop,
  };
  const panel = (
    <LayerPanel doc={squareDocument} activeId={undefined} onActive={noop} run={noop} view={view} />
  );

  it("names the first layers in the language of the page, and counts what is on them", () => {
    const html = render(panel, "ar");
    expect(html).toContain("القطع");
    expect(html).toContain("قطعة واحدة");
    expect(html).toContain("خطوط الإنشاء");
  });

  it("keeps the last layer of a kind", () => {
    expect(render(panel)).toContain(en.layers.lastOne);
  });

  it("gives the cut line an eye and no lock", () => {
    const html = render(panel);
    expect(html).toContain("line-cut-eye");
    expect(html).not.toContain("line-cut-lock");
  });
});
