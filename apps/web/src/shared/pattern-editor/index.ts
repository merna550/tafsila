/** The page's side of the editor worker: one request at a time, and while it runs only the newest is kept (spike #541). */
import type { PatternDocument } from "@tafsila/schemas";
import type { EditorRequest, EditorResponse, FinishedView } from "./protocol";

export type { FinishedView } from "./protocol";

/** An answer of one kind. */
type Answer<K extends EditorRequest["kind"]> = Extract<EditorResponse, { ok: true; kind: K }>;
/** A request without its id. */
type Ask = EditorRequest extends infer R ? (R extends EditorRequest ? Omit<R, "id"> : never) : never;

/** A running editor worker. */
export interface EditorClient {
  /** Drafts the sample pattern as a document. */
  openSample(): Promise<PatternDocument>;
  /** Builds the A4 PDF of the document. */
  exportPdf(doc: PatternDocument): Promise<Answer<"export">>;
  /** Asks for the cut line of a piece; older unanswered asks are dropped. */
  finish(doc: PatternDocument, pieceId: string, onView: (view: FinishedView) => void): void;
  /** Stops the worker. */
  dispose(): void;
}

/** Starts the worker. */
export function createEditorClient(): EditorClient {
  const worker = new Worker(new URL("./pattern-editor.worker.ts", import.meta.url), { type: "module" });
  const waiting = new Map<number, (r: EditorResponse) => void>();
  let id = 0;
  let busy = false;
  let newest: (() => void) | null = null;
  worker.onmessage = ({ data }: MessageEvent<EditorResponse>): void => {
    waiting.get(data.id)?.(data);
    waiting.delete(data.id);
  };
  const send = <K extends EditorRequest["kind"]>(ask: Ask & { kind: K }): Promise<Answer<K>> =>
    new Promise((resolve, reject) => {
      id += 1;
      waiting.set(id, (r) => (r.ok ? resolve(r as Answer<K>) : reject(new Error(r.code))));
      worker.postMessage({ ...ask, id });
    });
  const finish: EditorClient["finish"] = (doc, pieceId, onView) => {
    if (busy) {
      newest = () => finish(doc, pieceId, onView);
      return;
    }
    busy = true;
    void send({ kind: "finish", doc, pieceId })
      .then((r) => onView(r.view))
      .catch(() => undefined)
      .finally(() => {
        busy = false;
        const next = newest;
        newest = null;
        next?.();
      });
  };
  return {
    openSample: async () => (await send({ kind: "open-sample" })).doc,
    exportPdf: (doc) => send({ kind: "export", doc }),
    finish,
    dispose: () => worker.terminate(),
  };
}
