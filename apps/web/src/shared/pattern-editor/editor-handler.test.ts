import { generatePattern } from "@tafsila/engine";
import { applyCommand } from "@tafsila/pattern-document";
import { fromPatternResult } from "@tafsila/pattern-document/adapter";
import { seedDress, sizeM, squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { handleEditorRequest } from "./editor-handler";
import type { EditorAnswers } from "./protocol";

const doc = fromPatternResult(generatePattern(seedDress, sizeM), { title: "Dress", versionId: "v1" });
const opened = handleEditorRequest({ id: 7, kind: "open", job: { doc } });
const open = (opened.ok ? opened.answer : null) as EditorAnswers["open"];

describe("handleEditorRequest", () => {
  it("opens a document with every piece ready to draw and a clean report", () => {
    expect(opened).toMatchObject({ id: 7, ok: true });
    expect(open.pieces.map((p) => p.id)).toEqual(doc.pieces.map((p) => p.id));
    expect(open.report.status).toBe("pass");
    expect(open.scene.pieces).toHaveLength(open.pieces.length);
  });

  it("draws one piece again after an edit", () => {
    const piece = doc.pieces[0]!;
    const node = piece.nodes[0]!;
    const moved = applyCommand(doc, {
      type: "move-node",
      payload: { pieceId: piece.id, nodeId: node.id, to: { x: node.at.x - 20, y: node.at.y } },
    });
    const done = handleEditorRequest({
      id: 1,
      kind: "finish",
      job: { doc: { ...moved, pieces: [moved.pieces[0]!] } },
    });
    expect(done.ok && (done.answer as EditorAnswers["finish"]).piece.cutD).not.toBe(open.pieces[0]!.cutD);
  });

  it("reports a problem of the drawing as a failing check", () => {
    const crossing = applyCommand(squareDocument, {
      type: "move-node",
      payload: { pieceId: "square", nodeId: "top-right", to: { x: -200, y: 200 } },
    });
    const done = handleEditorRequest({ id: 1, kind: "check", job: { doc: crossing } });
    expect(done.ok && (done.answer as EditorAnswers["check"]).report.status).toBe("fail");
  });

  it("reads a file, makes its document and answers a refused one with its code only", () => {
    const attributes = { width: "100", height: "200" };
    const data = {
      root: { width: "500mm", viewBox: "0 0 500 500" },
      groups: [],
      shapes: [{ tag: "rect", group: -1, attributes }],
      leftOut: { texts: 0, images: 0, copies: 0, styles: 0 },
    } as const;
    const read = handleEditorRequest({ id: 1, kind: "read-svg", job: { data } });
    const { drawing } = (read as { answer: EditorAnswers["read-svg"] }).answer;
    const choice = {
      title: "Skirt",
      unitMm: drawing.unitMm,
      correction: 1,
      allowance: { kind: "without" },
      pieces: drawing.pieces,
    } as const;
    const made = handleEditorRequest({ id: 2, kind: "make-import", job: { choice } });
    const { document } = (made as { answer: EditorAnswers["make-import"] }).answer;
    expect(document!.pieces[0]!.nodes).toHaveLength(4);
    const strip = [{ ...drawing.pieces[0]!, id: "o9" }];
    const wide = { ...choice, allowance: { kind: "with", mm: 90 }, pieces: strip } as const;
    expect(handleEditorRequest({ id: 3, kind: "make-import", job: { choice: wide } })).toMatchObject({
      answer: { document: null, refused: [{ id: "o9" }] },
    });
    expect(handleEditorRequest({ id: 4, kind: "read-svg", job: { data: { ...data, shapes: [] } } })).toEqual({
      id: 4,
      ok: false,
      error: { code: "IMPORT_NO_PIECES", message: "IMPORT_NO_PIECES" },
    });
  });

  it("answers with the error when the document cannot be drawn", () => {
    const broken = { ...squareDocument, pieces: [{ ...squareDocument.pieces[0]!, nodes: [] }] };
    expect(handleEditorRequest({ id: 2, kind: "open", job: { doc: broken } })).toMatchObject({
      id: 2,
      ok: false,
    });
  });
});
