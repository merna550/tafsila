import { readFileSync } from "node:fs";
import { ENGINE_VERSION, generatePattern } from "@tafsila/engine";
import { applyCommand } from "@tafsila/pattern-document";
import { fromPatternResult } from "@tafsila/pattern-document/adapter";
import type { PatternDocument } from "@tafsila/schemas";
import { seedDress, sizeM } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { runExport, type ExportDeps } from "./export-handler";
import type { ExportMessage, ExportRequest } from "./protocol";

const FONT_DIR = new URL("../../../public/fonts/", import.meta.url);
const DEPS: ExportDeps = {
  loadFonts: () =>
    Promise.resolve({
      regular: new Uint8Array(readFileSync(new URL("IBMPlexSansArabic-Regular.ttf", FONT_DIR))),
      bold: new Uint8Array(readFileSync(new URL("IBMPlexSansArabic-Bold.ttf", FONT_DIR))),
    }),
};
const META = {
  title: "فستان نور",
  versionNo: 3,
  clientLabel: "",
  engineVersion: ENGINE_VERSION,
  createdAt: "2026-10-01T10:00:00Z",
};

/**
 * Builds a request for the seed dress.
 *
 * @param kind - File kind.
 * @param spec - The spec to draft.
 * @returns The request.
 */
function request(kind: ExportRequest["kind"], spec: unknown = seedDress): ExportRequest {
  return { id: 7, kind, input: { spec, measurements: sizeM }, meta: META };
}

const dress = fromPatternResult(generatePattern(seedDress, sizeM), { title: "Dress", versionId: "v1" });

/**
 * Exports a drawing as SVG.
 *
 * @param document - The drawing.
 * @param acceptProblems - Whether its problems were accepted.
 * @returns The answer.
 */
function exportDrawing(document: PatternDocument, acceptProblems?: boolean): Promise<ExportMessage> {
  return runExport({ id: 7, kind: "svg", document, acceptProblems, meta: META }, DEPS, () => undefined);
}

/**
 * The dress with one node of its first piece moved.
 *
 * @param dx - Move across, mm.
 * @param dy - Move down, mm.
 * @returns The drawing.
 */
function dressMoved(dx: number, dy: number): PatternDocument {
  const piece = dress.pieces.find((p) => p.id === "bodice-front")!;
  const side = piece.edges.find((edge) => edge.kind === "side")!;
  const node = piece.nodes.find((n) => n.id === side.toNode)!;
  const to = { x: node.at.x + dx, y: node.at.y + dy };
  return applyCommand(dress, { type: "move-node", payload: { pieceId: piece.id, nodeId: node.id, to } });
}

/**
 * Reads bytes as Latin-1 text.
 *
 * @param bytes - File bytes.
 * @returns The text.
 */
function latin1(bytes: ArrayBuffer): string {
  return Buffer.from(bytes).toString("latin1");
}

describe("runExport", () => {
  it("makes an SVG at 1:1 with a width in mm", async () => {
    const answer = await runExport(request("svg"), DEPS, () => undefined);
    if (!("ok" in answer) || !answer.ok) throw new Error("expected a file");
    const text = new TextDecoder().decode(answer.bytes);
    expect(text.startsWith("<svg")).toBe(true);
    expect(text).toMatch(/width="[\d.]+mm"/);
    expect(answer).toMatchObject({ id: 7, kind: "svg", mime: "image/svg+xml", pageCount: null });
  });

  it("makes an A4 PDF whose page count matches the file and reports progress", async () => {
    const progress: ExportMessage[] = [];
    const answer = await runExport(request("a4"), DEPS, (m) => progress.push(m));
    if (!("ok" in answer) || !answer.ok) throw new Error("expected a file");
    const text = latin1(answer.bytes);
    expect(text.startsWith("%PDF-")).toBe(true);
    const pages = text.match(/\/Type \/Page(?!\w)/g) ?? [];
    expect(pages).toHaveLength(Number(answer.pageCount));
    expect(answer.mime).toBe("application/pdf");
    expect(progress.length).toBeGreaterThan(0);
    expect(progress.every((m) => "progress" in m && m.id === 7)).toBe(true);
  });

  it("makes an A0 PDF whose pages match the file and names no cover", async () => {
    const answer = await runExport(request("a0"), DEPS, () => undefined);
    if (!("ok" in answer) || !answer.ok) throw new Error("expected a file");
    const text = latin1(answer.bytes);
    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text.match(/\/Type \/Page(?!\w)/g) ?? []).toHaveLength(Number(answer.pageCount));
    const box = /\/MediaBox \[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(text);
    const sides = [Number(box![1]), Number(box![2])].sort((a, b) => a - b);
    expect(sides[0]).toBeCloseTo(2383.94, 1);
    expect(sides[1]).toBeCloseTo(3370.39, 1);
  });

  it("refuses a pattern that fails validation instead of exporting it", async () => {
    const answer = await runExport(request("a4", null), DEPS, () => undefined);
    expect(answer).toMatchObject({ id: 7, ok: false, error: { code: "PATTERN_INVALID" } });
  });

  it("answers FONT_LOAD_FAILED when the fonts cannot be loaded", async () => {
    const answer = await runExport(
      request("a4"),
      { loadFonts: () => Promise.reject(new Error("offline")) },
      () => undefined,
    );
    expect(answer).toMatchObject({ ok: false, error: { code: "FONT_LOAD_FAILED" } });
  });

  it("makes the same file from an unedited drawing as from its version", async () => {
    const [drawing, version] = await Promise.all([
      exportDrawing(dress),
      runExport(request("svg"), DEPS, () => undefined),
    ]);
    if (!("ok" in drawing) || !drawing.ok || !("ok" in version) || !version.ok)
      throw new Error("expected files");
    const text = new TextDecoder();
    expect(text.decode(drawing.bytes)).toBe(text.decode(version.bytes));
  });

  it("asks before it exports a drawing whose seams no longer match, then makes the file", async () => {
    const edited = dressMoved(0, 20);
    const answer = await exportDrawing(edited);
    expect(answer).toMatchObject({ ok: false, error: { code: "DOCUMENT_HAS_PROBLEMS" } });
    expect("ok" in answer && !answer.ok && answer.error.details!.length).toBeGreaterThan(0);
    expect(await exportDrawing(edited, true)).toMatchObject({ ok: true, kind: "svg" });
  });

  it("refuses a crossing outline and names the piece, even when its problems were accepted", async () => {
    const answer = await exportDrawing(dressMoved(-500, -200), true);
    expect(answer).toMatchObject({
      ok: false,
      error: { code: "DOCUMENT_BROKEN", details: [{ en: "Front bodice" }] },
    });
  });
});
