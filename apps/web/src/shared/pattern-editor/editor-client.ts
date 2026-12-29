/**
 * Talks to the editor worker. Requests with the same key (a piece, or a check) wait for each other and only the newest
 * waits, so a drag never fills the queue and still sees its cut line follow (issue #550).
 */
import type { EditorJobs, EditorKind, EditorOutcome, EditorRequest, EditorResponse } from "./protocol";

/** The part of a Web Worker the client uses; tests pass a fake one. */
export interface EditorWorker {
  /** Sends a request. */
  postMessage(request: EditorRequest): void;
  /** Stops the worker. */
  terminate(): void;
  /** Called with each answer. */
  onmessage: ((event: { data: EditorResponse }) => void) | null;
  /** Called when the worker cannot load or crashes outside a request. */
  onerror: ((event: unknown) => void) | null;
}

/** Creates a worker. */
export type EditorWorkerFactory = () => EditorWorker;

/** A running connection to one worker. */
export interface EditorClient {
  /** Sends one request; resolves `stale` when a newer one with the same key replaced it before it was sent. */
  run<Kind extends EditorKind>(kind: Kind, job: EditorJobs[Kind]): Promise<EditorOutcome<Kind>>;
  /** Stops the worker; everything still waiting resolves as stale. */
  dispose(): void;
}

/** A request and who waits for it. */
interface Waiting {
  readonly request: EditorRequest;
  readonly resolve: (outcome: EditorOutcome<EditorKind>) => void;
}

/** One key: the request the worker has, and the newest one after it. */
interface Lane {
  readonly sent: Waiting;
  readonly next: Waiting | null;
}

/**
 * What a request waits behind.
 *
 * @param request - The request.
 * @returns The kind, with the piece for `finish`.
 */
function laneKey(request: EditorRequest): string {
  return request.kind === "finish" ? `finish:${request.job.doc.pieces[0]?.id ?? ""}` : request.kind;
}

/**
 * Starts a worker and wraps it.
 *
 * @param factory - Creates the worker.
 * @returns The client.
 */
export function createEditorClient(factory: EditorWorkerFactory): EditorClient {
  const worker = factory();
  const lanes = new Map<string, Lane>();
  let lastId = 0;

  /**
   * Sends a request and marks its lane as busy.
   *
   * @param key - The lane.
   * @param waiting - The request.
   */
  function send(key: string, waiting: Waiting): void {
    lanes.set(key, { sent: waiting, next: null });
    worker.postMessage(waiting.request);
  }

  /**
   * Answers everything that waits and empties the lanes.
   *
   * @param outcome - What they get.
   */
  function settleAll(outcome: EditorOutcome<EditorKind>): void {
    const all = [...lanes.values()];
    lanes.clear();
    for (const { sent, next } of all) {
      sent.resolve(outcome);
      next?.resolve(outcome);
    }
  }

  worker.onmessage = ({ data: { id, ...result } }): void => {
    const [key, lane] = [...lanes].find(([, { sent }]) => sent.request.id === id) ?? [];
    if (key === undefined || !lane) return;
    lanes.delete(key);
    if (lane.next) send(key, lane.next);
    lane.sent.resolve(result);
  };
  worker.onerror = (): void =>
    settleAll({ ok: false, error: { code: "WORKER_FAILED", message: "The editor worker failed" } });

  return {
    run<Kind extends EditorKind>(kind: Kind, job: EditorJobs[Kind]) {
      lastId += 1;
      const request = { id: lastId, kind, job } as unknown as EditorRequest;
      const key = laneKey(request);
      return new Promise<EditorOutcome<Kind>>((resolve) => {
        const waiting = { request, resolve } as unknown as Waiting;
        const lane = lanes.get(key);
        if (!lane) return send(key, waiting);
        lane.next?.resolve({ stale: true });
        lanes.set(key, { ...lane, next: waiting });
      });
    },
    dispose() {
      settleAll({ stale: true });
      worker.terminate();
    },
  };
}
