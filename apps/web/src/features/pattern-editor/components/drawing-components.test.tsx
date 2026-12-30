import { squareDocument } from "@tafsila/test-fixtures";
import { ToastProvider } from "@tafsila/ui";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MESSAGES, renderWithIntl } from "@/shared/i18n/testing";
import { useEditorStore } from "../hooks/use-editor-store";
import { emptySketch } from "../model/sketch";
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

beforeEach(() => useEditorStore.getState().reset());

describe("DrawBar", () => {
  // A server render reads the first state of the store, so the tool is put there and taken back.
  const bar = (tool: "select" | "polygon" | "rectangle"): string => {
    const first = useEditorStore.getInitialState();
    Object.assign(first, { tool });
    const html = render(<DrawBar />);
    Object.assign(first, { tool: "select" });
    return html;
  };

  it("shows only for a drawing tool, with the switches that count for it", () => {
    expect(bar("select")).not.toContain("draw-bar");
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
  it("names the first layers in the language of the page, and counts what is on them", () => {
    const html = render(<LayerPanel doc={squareDocument} run={noop} />, "ar");
    expect(html).toContain("القطع");
    expect(html).toContain("قطعة واحدة");
    expect(html).toContain("خطوط الإنشاء");
  });

  it("keeps the last layer of a kind", () => {
    expect(render(<LayerPanel doc={squareDocument} run={noop} />)).toContain(en.layers.lastOne);
  });

  it("gives the cut line an eye and no lock", () => {
    const html = render(<LayerPanel doc={squareDocument} run={noop} />);
    expect(html).toContain("line-cut-eye");
    expect(html).not.toContain("line-cut-lock");
  });
});
