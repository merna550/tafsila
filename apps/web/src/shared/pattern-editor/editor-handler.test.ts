import { applyCommand } from "@tafsila/pattern-document";
import { seedDress, sizeM, squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { handleEditorRequest } from "./editor-handler";
import type { EditorAnswers } from "./protocol";

const opened = handleEditorRequest({
  id: 7,
  kind: "open",
  job: { input: { spec: seedDress, measurements: sizeM }, title: "Dress", versionId: "v1" },
});
const open = (opened.ok ? opened.answer : null) as EditorAnswers["open"];

describe("handleEditorRequest", () => {
  it("opens a version as a document with every piece ready to draw and a clean report", () => {
    expect(opened).toMatchObject({ id: 7, ok: true });
    expect(open.doc.origin).toMatchObject({ kind: "engine", versionId: "v1", detached: false });
    expect(open.pieces.map((p) => p.id)).toEqual(open.doc.pieces.map((p) => p.id));
    expect(open.report.status).toBe("pass");
    expect(open.scene.pieces).toHaveLength(open.pieces.length);
  });

  it("draws one piece again after an edit", () => {
    const piece = open.doc.pieces[0]!;
    const node = piece.nodes[0]!;
    const doc = applyCommand(open.doc, {
      type: "move-node",
      payload: { pieceId: piece.id, nodeId: node.id, to: { x: node.at.x - 20, y: node.at.y } },
    });
    const done = handleEditorRequest({
      id: 1,
      kind: "finish",
      job: { doc: { ...doc, pieces: [doc.pieces[0]!] } },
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

  it("answers with the error when the version cannot be drafted", () => {
    const job = { input: { spec: null, measurements: null }, title: "", versionId: "v" };
    expect(handleEditorRequest({ id: 2, kind: "open", job })).toMatchObject({ id: 2, ok: false });
  });
});
