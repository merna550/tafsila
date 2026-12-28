/// <reference lib="webworker" />
/** The editor's worker: the only place that loads offsetting, lengths and the PDF builder (spike #541, ADR-243). */
import { buildPatternScene, generatePattern } from "@tafsila/engine";
import { pathLength } from "@tafsila/engine/geometry";
import { pathData } from "@tafsila/pattern-document";
import { finishPiece, fromPatternResult, toPatternResult } from "@tafsila/pattern-document/adapter";
import { seedDress, sizeM } from "@tafsila/test-fixtures";
import type { PatternDocument } from "@tafsila/schemas";
import type { EditorRequest, EditorResponse, FinishedView } from "./protocol";

/** The seed dress as a document. */
function sample(): PatternDocument {
  return fromPatternResult(generatePattern(seedDress, sizeM), "dress");
}

/** Cut line and edge lengths of one piece. */
function finish(doc: PatternDocument, pieceId: string): FinishedView {
  const started = performance.now();
  const done = finishPiece(doc, pieceId);
  if (!done) throw new Error("PIECE_MISSING");
  const { piece, cutLine } = done;
  const count = piece.stitchPath.length;
  const edgeMm = Object.fromEntries(
    piece.edges.map((e) => {
      const n = ((e.toSegment - e.fromSegment + count) % count) + 1;
      const run = Array.from({ length: n }, (_, k) => piece.stitchPath[(e.fromSegment + k) % count]!);
      return [e.id, pathLength(run)];
    }),
  );
  return {
    cutD: cutLine === "failed" ? "" : pathData(piece.cutPath),
    cutLine,
    edgeMm,
    ms: performance.now() - started,
  };
}

/** A font file of the app. */
async function font(name: string): Promise<Uint8Array> {
  return new Uint8Array(await (await fetch(`/fonts/${name}`)).arrayBuffer());
}

/** Answers one request. */
async function answer(request: EditorRequest): Promise<EditorResponse> {
  const { id } = request;
  if (request.kind === "open-sample") return { id, ok: true, kind: "open-sample", doc: sample() };
  if (request.kind === "finish")
    return { id, ok: true, kind: "finish", view: finish(request.doc, request.pieceId) };
  const { buildA4Pdf } = await import("@tafsila/export");
  const result = toPatternResult(request.doc);
  const [regular, bold] = await Promise.all([
    font("IBMPlexSansArabic-Regular.ttf"),
    font("IBMPlexSansArabic-Bold.ttf"),
  ]);
  const pdf = await buildA4Pdf(
    result,
    buildPatternScene(result),
    {
      title: request.doc.title,
      versionNo: 1,
      clientLabel: "",
      engineVersion: result.engineVersion,
      createdAt: new Date(0).toISOString(),
    },
    { fonts: { regular, bold } },
  );
  const problems = result.validation.checks.filter((c) => c.status === "fail").map((c) => c.message);
  return {
    id,
    ok: true,
    kind: "export",
    bytes: pdf.bytes as Uint8Array<ArrayBuffer>,
    pages: pdf.pageCount,
    problems,
  };
}

self.onmessage = (event: MessageEvent<EditorRequest>): void => {
  void answer(event.data)
    .catch((error: unknown): EditorResponse => ({ id: event.data.id, ok: false, code: String(error) }))
    .then((response) => self.postMessage(response));
};
