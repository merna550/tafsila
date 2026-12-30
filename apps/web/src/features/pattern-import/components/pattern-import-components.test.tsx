import type { ImportedDrawing } from "@tafsila/pattern-document";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES, renderWithIntl } from "@/shared/i18n/testing";
import { firstAnswers, withRefused, type ImportAnswers, type ImportProblem } from "../model/import-state";
import { ImportQuestions } from "./ImportQuestions";
import { Refusal } from "./Refusal";

vi.mock("@/shared/i18n", () => ({ useRouter: vi.fn() }));

const t = MESSAGES.en.patternImport;
const noop = (): void => undefined;
const DRAWING: ImportedDrawing = {
  unitMm: 1,
  isSizeKnown: true,
  isOwnFile: false,
  pieces: [
    {
      id: "a",
      name: "<b>Front</b>",
      outline: [
        { kind: "line", from: { x: 0, y: 0 }, to: { x: 100, y: 0 } },
        {
          kind: "cubic",
          from: { x: 100, y: 0 },
          c1: { x: 120, y: 50 },
          c2: { x: 50, y: 90 },
          to: { x: 0, y: 0 },
        },
      ],
      widthMm: 110,
      heightMm: 50,
      isPageFrame: false,
    },
  ],
  leftOut: { lines: 2, texts: 1, images: 0, copies: 0, styles: 0, unreadable: 0 },
};

/**
 * Renders the questions of a file.
 *
 * @param drawing - What differs from the usual drawing.
 * @param answers - Changes the first answers.
 * @returns The HTML.
 */
function questions(
  drawing: Partial<ImportedDrawing> = {},
  answers: (first: ImportAnswers) => ImportAnswers = (first) => first,
): string {
  const found = { ...DRAWING, ...drawing };
  const file = { name: "skirt.svg", bytes: 240_000, unit: "cm", drawing: found } as const;
  const step = { kind: "ready", file, answers: answers(firstAnswers(found)) } as const;
  return renderWithIntl(<ImportQuestions step={step} onAnswer={noop} disabled={false} dir="ltr" />, "en");
}

describe("the questions of an import", () => {
  it("shows the file, what is left out, and a line question without an answer", () => {
    const html = questions();
    expect(html).toContain("240 KB");
    expect(html).toContain("2 inner lines and 1 text");
    expect(html).toContain('viewBox="-');
    expect(html).toContain("11 cm wide × 5 cm high");
    expect(html.match(/role="radio"/g)).toHaveLength(2);
    expect(html).not.toMatch(/role="radio"[^>]*aria-checked="true"/);
    for (const warning of ["import-style-warning", "import-size-warning", "import-check"])
      expect(html).not.toContain(warning);
  });

  it("writes a name of the file as text", () => {
    expect(questions()).toContain("&lt;b&gt;Front&lt;/b&gt;");
  });

  it("warns about styles that may hide or move pieces, and asks to confirm the pieces too", () => {
    const html = questions({ isSizeKnown: false, leftOut: { ...DRAWING.leftOut, styles: 1 } });
    expect(html).toContain('data-testid="import-style-warning"');
    expect(html).toContain(t.size.stylesTitle);
    expect(html).toContain(t.size.checkStyles);
    expect(html).not.toContain("import-size-warning");
  });

  it("warns about an unknown size", () => {
    const html = questions({ isSizeKnown: false });
    expect(html).toContain(t.size.unknownTitle);
    expect(html).toContain("import-check");
  });

  it("does not ask for the line of our own files", () => {
    const html = questions({ isOwnFile: true });
    expect(html).toContain(t.line.ownFile);
    expect(html).not.toContain('role="radio"');
  });

  it("says why a piece was not made and that nothing is imported yet", () => {
    const html = questions({}, (first) =>
      withRefused({ ...first, line: "with" }, [{ id: "a", reason: "NO_STITCH_LINE" }]),
    );
    expect(html).toContain(t.pieces.NO_STITCH_LINE);
    expect(html).toContain(t.refused.title);
    expect(html).toContain('data-testid="import-allowance"');
  });
});

describe("a refused file", () => {
  it.each(Object.keys(t.problems) as ImportProblem[])("%s has its texts in both languages", (problem) => {
    for (const locale of ["ar", "en"] as const) {
      const html = renderWithIntl(<Refusal problem={problem} onBrowse={noop} />, locale);
      expect(html).toContain(MESSAGES[locale].patternImport.problems[problem].title);
      expect(html).not.toContain("patternImport.");
      expect(html).not.toContain("{");
      expect(html.includes("border-danger")).toBe(problem === "IMPORT_HAS_ENTITIES");
    }
  });
});
