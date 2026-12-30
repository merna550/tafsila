/**
 * Talks to the editor worker. Requests with the same key (a piece, or a check) wait for each other and only the newest
 * waits, so a drag never fills the queue and still sees its cut line follow (issue #550). An import works on a file
 * nobody has checked yet, so it has a time limit: the worker is stopped and the next request gets a new one (issue #551).
 */
import { IMPORT_TIME_LIMIT_MS, type ImportErrorCode } from "@tafsila/pattern-document";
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

/** How long the requests that read a file may take, in ms. */
const TIME_LIMITS_MS: Readonly<Partial<Record<EditorKind, number>>> = {
  "read-svg": IMPORT_TIME_LIMIT_MS,
  "make-import": IMPORT_TIME_LIMIT_MS,
};

/**
 * The outcome of a request without an answer.
 *
 * @param code - `WORKER_FAILED`, or `IMPORT_TIMEOUT` for the request that took too long.
 * @param message - For the log.
 * @returns The outcome.
 */
function failed(code: "WORKER_FAILED" | ImportErrorCode, message: string): EditorOutcome<EditorKind> {
  return { ok: false, error: { code, message } };
}
/** What everything gets that waits for a worker that crashed or was stopped. */
const WORKER_FAILED = failed("WORKER_FAILED", "The editor worker failed");

/** One key: the request the worker has, and the newest one after it. */
interface Lane {
  readonly sent: Waiting;
  readonly next: Waiting | null;
  /** Stops the worker when the request takes too long. */
  readonly timer?: ReturnType<typeof setTimeout>;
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
  let worker = connect();
  const lanes = new Map<string, Lane>();
  let lastId = 0;

  /**
   * Sends a request and marks its lane as busy.
   *
   * @param key - The lane.
   * @param waiting - The request.
   */
  function send(key: string, waiting: Waiting): void {
    const limit = TIME_LIMITS_MS[waiting.request.kind];
    const timer = limit === undefined ? undefined : setTimeout(() => stopAt(key), limit);
    lanes.set(key, { sent: waiting, next: null, ...(timer === undefined ? {} : { timer }) });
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
    for (const { sent, next, timer } of all) {
      clearTimeout(timer);
      sent.resolve(outcome);
      next?.resolve(outcome);
    }
  }

  /**
   * Starts a worker and listens to it.
   *
   * @returns The worker.
   */
  function connect(): EditorWorker {
    const started = factory();
    started.onmessage = ({ data }): void => receive(data);
    started.onerror = (): void => settleAll(WORKER_FAILED);
    return started;
  }

  /**
   * Hands an answer to who waits for it and sends the next request of its lane.
   *
   * @param response - The answer.
   */
  function receive({ id, ...result }: EditorResponse): void {
    const [key, lane] = [...lanes].find(([, { sent }]) => sent.request.id === id) ?? [];
    if (key === undefined || !lane) return;
    clearTimeout(lane.timer);
    lanes.delete(key);
    if (lane.next) send(key, lane.next);
    lane.sent.resolve(result);
  }

  /**
   * Stops a worker that does not answer in time and starts a new one. A worker does one thing at a time, so what else
   * waits is lost with it.
   *
   * @param key - The lane of the request that took too long.
   */
  function stopAt(key: string): void {
    worker.terminate();
    lanes.get(key)?.sent.resolve(failed("IMPORT_TIMEOUT", "The import took too long"));
    settleAll(WORKER_FAILED);
    worker = connect();
  }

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
