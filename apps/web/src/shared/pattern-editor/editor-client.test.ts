import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it, vi } from "vitest";
import { createEditorClient, type EditorWorker } from "./editor-client";
import type { EditorRequest } from "./protocol";

const error = { code: "X", message: "x" };

// A client on a worker that only records; `answer` replies to one request.
const setup = () => {
  const sent: EditorRequest[] = [];
  const terminate = vi.fn();
  const worker: EditorWorker = {
    postMessage: (request) => {
      sent.push(request);
    },
    terminate,
    onmessage: null,
    onerror: null,
  };
  const client = createEditorClient(() => worker);
  const answer = (id: number) => worker.onmessage!({ data: { id, ok: false, error } });
  return { sent, terminate, worker, client, answer };
};
// The square under another piece id.
const docOf = (id: string) => ({ ...squareDocument, pieces: [{ ...squareDocument.pieces[0]!, id }] });

describe("createEditorClient", () => {
  it("keeps one request per piece in the worker and drops all waiting ones but the newest", async () => {
    const { sent, client, answer } = setup();
    const outcomes = [1, 2, 3].map(() => client.run("finish", { doc: docOf("front") }));
    expect(sent).toHaveLength(1);
    await expect(outcomes[1]).resolves.toEqual({ stale: true });
    answer(1);
    await expect(outcomes[0]).resolves.toEqual({ ok: false, error });
    expect(sent.map((r) => r.id)).toEqual([1, 3]);
    answer(3);
    await expect(outcomes[2]).resolves.toEqual({ ok: false, error });
  });

  it("does not make another piece or a check wait", () => {
    const { sent, client } = setup();
    void client.run("finish", { doc: docOf("front") });
    void client.run("finish", { doc: docOf("back") });
    void client.run("check", { doc: squareDocument });
    expect(sent.map((r) => r.kind)).toEqual(["finish", "finish", "check"]);
  });

  it("ignores an answer nobody waits for", () => {
    const { answer } = setup();
    expect(() => answer(9)).not.toThrow();
  });

  it("fails every request when the worker cannot run, and marks them stale on dispose", async () => {
    const first = setup();
    const failing = first.client.run("check", { doc: squareDocument });
    first.worker.onerror!(null);
    await expect(failing).resolves.toMatchObject({ ok: false, error: { code: "WORKER_FAILED" } });
    const second = setup();
    const waiting = second.client.run("check", { doc: squareDocument });
    second.client.dispose();
    await expect(waiting).resolves.toEqual({ stale: true });
    expect(second.terminate).toHaveBeenCalledOnce();
  });

  it("stops the worker of an import after 10 s and goes on with a new one", async () => {
    vi.useFakeTimers();
    try {
      const { sent, terminate, client, answer } = setup();
      const data = {
        root: {},
        groups: [],
        shapes: [],
        leftOut: { texts: 0, images: 0, copies: 0, styles: 0 },
      };
      const late = client.run("read-svg", { data });
      const other = client.run("check", { doc: squareDocument });
      vi.advanceTimersByTime(9_999);
      expect(terminate).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(terminate).toHaveBeenCalledOnce();
      await expect(late).resolves.toMatchObject({ error: { code: "IMPORT_TIMEOUT" } });
      await expect(other).resolves.toMatchObject({ error: { code: "WORKER_FAILED" } });

      const inTime = client.run("read-svg", { data });
      expect(sent.at(-1)!.id).toBe(3);
      answer(3);
      await expect(inTime).resolves.toEqual({ ok: false, error });
      vi.advanceTimersByTime(20_000);
      expect(terminate).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
