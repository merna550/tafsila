import type { WorkshopSizeChart } from "@tafsila/schemas";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import type { CellEditing } from "../hooks/use-cell-editing";
import { CellProblems } from "./CellProblems";
import { SizeChartTable } from "./SizeChartTable";

const CHART = {
  id: "c1",
  name: "Blouses",
  labelling: "letters",
  sizeOrder: ["S", "M"],
  baseSize: "M",
  sizes: { S: { unit: "mm", bust: 880 }, M: { unit: "mm", bust: 920 } },
  edited: { S: ["bust"] },
  isSystem: false,
  updatedAt: "2026-12-16T10:00:00.000Z",
} as unknown as WorkshopSizeChart;

/** An editing state with nothing typed. */
const IDLE: CellEditing = { drafts: {}, errors: {}, issues: [], setDraft: vi.fn(), commit: vi.fn() };

describe("SizeChartTable", () => {
  it("draws an input per cell with its value in cm, marks the base size and the hand-edited cell", () => {
    const html = renderWithIntl(<SizeChartTable chart={CHART} readOnly={false} onCommit={vi.fn()} />, "en");
    expect(html).toContain('aria-label="Bust, size S"');
    expect(html).toContain('value="88"');
    expect(html).toContain('value="92"');
    expect(html).toContain("· base");
    expect(html).toContain('title="edited by hand"');
    expect(html.match(/title="edited by hand"/g)).toHaveLength(1);
  });

  it("is plain text, with no input, for the standard chart", () => {
    const html = renderWithIntl(<SizeChartTable chart={CHART} readOnly onCommit={vi.fn()} />, "ar");
    expect(html).not.toContain("<input");
    expect(html).toContain("هذا الجدول للقراءة فقط");
  });

  it("shows the step between the base size and its neighbour", () => {
    const html = renderWithIntl(<SizeChartTable chart={CHART} readOnly onCommit={vi.fn()} />, "en");
    expect(html).toContain(">4<");
  });
});

describe("CellProblems", () => {
  it("renders nothing without problems", () => {
    expect(renderWithIntl(<CellProblems editing={IDLE} />, "en")).toBe("");
  });

  it("shows a typing problem under the measurement name", () => {
    const html = renderWithIntl(
      <CellProblems editing={{ ...IDLE, errors: { "M.bust": "notANumber" } }} />,
      "en",
    );
    expect(html).toContain("Bust: Enter a number in cm");
  });

  it("shows the server's rule message in the page language", () => {
    const issue = {
      code: "x",
      fields: ["bust"],
      size: "S",
      message_ar: "الصدر أصغر من اللازم",
      message_en: "Bust too small",
    };
    const editing = { ...IDLE, issues: [issue] };
    expect(renderWithIntl(<CellProblems editing={editing} />, "ar")).toContain(
      "مقاس S: الصدر أصغر من اللازم",
    );
    expect(renderWithIntl(<CellProblems editing={editing} />, "en")).toContain("Size S: Bust too small");
  });
});
