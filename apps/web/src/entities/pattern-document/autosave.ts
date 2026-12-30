/**
 * Autosave controller of the pattern editor (FR-EDIT-04, ADR-549), without React so it can be tested with fake timers.
 * It sends one request at a time, ends on the newest document, and says `saved` only when the server has everything.
 */
import { ApiError, clientApiError } from "@/shared/api";

/** Wait after the last edit, in milliseconds. */
export const AUTOSAVE_DELAY_MS = 2_000;
/** Longest wait after the first unsaved edit, in milliseconds. */
export const AUTOSAVE_MAX_WAIT_MS = 15_000;
/** Longest wait before a try again, in milliseconds; it repeats until a save works. */
export const AUTOSAVE_RETRY_MS = 30_000;
/** Waits before each try again, in milliseconds; the last one repeats. */
const RETRY_DELAYS_MS = [
  AUTOSAVE_DELAY_MS,
  AUTOSAVE_DELAY_MS * 2,
  AUTOSAVE_DELAY_MS * 2 * 2,
  AUTOSAVE_RETRY_MS,
] as const;
const MS_PER_SECOND = 1_000;
const RATE_LIMITED_STATUS = 429;
const FIRST_CLIENT_ERROR_STATUS = 400;
const FIRST_SERVER_ERROR_STATUS = 500;
/** The server refused the save because another page or device changed the document. */
const CONFLICT_CODE = "PATTERN_DOCUMENT_CONFLICT";

/**
 * Whether the server refused a call because another page or device changed the document.
 *
 * @param error - What the call rejected with.
 * @returns True for a conflict.
 */
export function isDocumentConflict(error: unknown): boolean {
  return error instanceof ApiError && error.code === CONFLICT_CODE;
}

/** What the save status shows. */
export type AutosaveState =
  /** The server has the newest document. */
  | { readonly status: "saved" }
  /** There are edits that wait for the next save. */
  | { readonly status: "pending" }
  /** A save is on its way. */
  | { readonly status: "saving" }
  /** The server was not reached; the same document is sent again later. */
  | { readonly status: "retrying"; readonly code: string }
  /** Another page changed the document. Nothing is sent until `reset`. */
  | { readonly status: "conflict" }
  /** The server refused the document. The next edit or `flush` tries again; without a session it is also sent again later. */
  | { readonly status: "failed"; readonly error: ApiError };

/** What {@link createAutosave} needs. */
export interface AutosaveOptions<T> {
  /** Sends one document. Rejects with an `ApiError`. */
  readonly save: (document: T) => Promise<void>;
  /** Told about every new state. */
  readonly onState: (state: AutosaveState) => void;
  /** Current time in milliseconds. */
  readonly now?: () => number;
}

/** The running autosave of one open document. */
export interface Autosave<T> {
  /** Takes the document after an edit. */
  readonly change: (document: T) => void;
  /** Sends what is unsaved now; true when the server has the newest document. */
  readonly flush: () => Promise<boolean>;
  /** Forgets unsent edits, for a page that now shows what the server holds (after a restore or a conflict). */
  readonly reset: () => void;
  /** Stops for good. A request on its way is not cancelled. */
  readonly dispose: () => void;
}

/** What to do after a failed save. */
type Failure =
  | { readonly kind: "conflict" }
  | { readonly kind: "retry"; readonly code: string; readonly afterMs?: number }
  | { readonly kind: "refused"; readonly error: ApiError; readonly sendSameFirst: boolean };

/**
 * Reads what a failed save means.
 *
 * @param error - What `save` rejected with.
 * @returns The reaction.
 */
function failureOf(error: unknown): Failure {
  if (!(error instanceof ApiError))
    return { kind: "refused", error: clientApiError("unknown"), sendSameFirst: false };
  const { code, kind, status, retryAfterSeconds } = error;
  if (isDocumentConflict(error)) return { kind: "conflict" };
  const mayBeStored = status < FIRST_CLIENT_ERROR_STATUS || status >= FIRST_SERVER_ERROR_STATUS;
  if (mayBeStored || status === RATE_LIMITED_STATUS)
    return {
      kind: "retry",
      code,
      ...(retryAfterSeconds !== undefined && { afterMs: retryAfterSeconds * MS_PER_SECOND }),
    };
  // A session that ended says nothing about an earlier try of the same document, so that one still goes first.
  return { kind: "refused", error, sendSameFirst: kind === "unauthenticated" || kind === "forbidden" };
}

/** Keeps the unsaved work of one document and sends it. */
class AutosaveController<T> implements Autosave<T> {
  private readonly save: (document: T) => Promise<void>;
  private readonly now: () => number;
  private readonly onState: (state: AutosaveState) => void;
  /** Newest document that was never sent. */
  private waiting: { readonly document: T; readonly since: number } | undefined;
  /** Document whose save has no clear answer yet: it is sent again before a newer one. */
  private unanswered: { readonly document: T } | undefined;
  private running: Promise<boolean> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  /** Raised by `reset` and `dispose`, so the answer of an older request is ignored. */
  private generation = 0;
  private status: AutosaveState["status"] = "saved";
  private disposed = false;

  /**
   * Creates an idle controller.
   *
   * @param options - How to save and whom to tell.
   */
  constructor({ save, onState, now = Date.now }: AutosaveOptions<T>) {
    this.save = save;
    this.onState = onState;
    this.now = now;
  }

  readonly change = (document: T): void => {
    if (this.disposed || this.status === "conflict") return;
    this.waiting = { document, since: this.waiting?.since ?? this.now() };
    if (!this.running && this.status !== "retrying") this.schedule();
  };

  readonly flush = async (): Promise<boolean> => {
    while (this.running ?? this.hasUnsent()) if (!(await (this.running ?? this.send()))) return false;
    return this.status === "saved";
  };

  readonly reset = (): void => {
    this.forget();
    if (!this.disposed) this.show({ status: "saved" });
  };

  readonly dispose = (): void => {
    this.forget();
    this.disposed = true;
  };

  /**
   * Tells whether a document can be sent now.
   *
   * @returns True with unsent work and no conflict.
   */
  private hasUnsent(): boolean {
    return this.status !== "conflict" && (this.waiting ?? this.unanswered) !== undefined;
  }

  /** Drops all unsent work and the answers still on their way. */
  private forget(): void {
    clearTimeout(this.timer);
    this.generation += 1;
    this.waiting = undefined;
    this.unanswered = undefined;
    this.running = undefined;
    this.failures = 0;
  }

  /**
   * Keeps and reports a state.
   *
   * @param state - The new state.
   */
  private show(state: AutosaveState): void {
    this.status = state.status;
    this.onState(state);
  }

  /** Plans the next save: soon after the last edit, but not later than the longest wait after the first. */
  private schedule(): void {
    const since = this.waiting?.since ?? this.now();
    const latest = since + AUTOSAVE_MAX_WAIT_MS - this.now();
    this.sendAfter(Math.max(0, Math.min(AUTOSAVE_DELAY_MS, latest)));
    if (this.status !== "pending") this.show({ status: "pending" });
  }

  /**
   * Starts the timer of the next request.
   *
   * @param delayMs - How long to wait.
   */
  private sendAfter(delayMs: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.send(), delayMs);
  }

  /**
   * Sends the next document.
   *
   * @returns True when the server took it.
   */
  private send(): Promise<boolean> {
    clearTimeout(this.timer);
    const next = this.unanswered ?? this.waiting;
    if (!next) return Promise.resolve(true);
    // Without an unanswered one, the waiting document is the one on its way now.
    if (!this.unanswered) this.waiting = undefined;
    this.unanswered = next;
    this.show({ status: "saving" });
    const { generation } = this;
    this.running = this.save(next.document).then(
      () => generation === this.generation && this.succeed(),
      (error: unknown) => {
        if (generation === this.generation) this.fail(next.document, failureOf(error));
        return false;
      },
    );
    return this.running;
  }

  /**
   * Reacts to a stored document.
   *
   * @returns Always true.
   */
  private succeed(): true {
    this.running = undefined;
    this.unanswered = undefined;
    this.failures = 0;
    if (this.waiting) this.schedule();
    else this.show({ status: "saved" });
    return true;
  }

  /**
   * Reacts to a failed save.
   *
   * @param document - What was sent.
   * @param failure - What the failure means.
   */
  private fail(document: T, failure: Failure): void {
    this.running = undefined;
    if (failure.kind === "conflict") {
      this.show({ status: "conflict" });
      return;
    }
    if (failure.kind === "retry") {
      const step = Math.min(this.failures, RETRY_DELAYS_MS.length - 1);
      this.failures += 1;
      this.show({ status: "retrying", code: failure.code });
      this.sendAfter(failure.afterMs ?? RETRY_DELAYS_MS[step]!);
      return;
    }
    const newer = this.waiting;
    if (!failure.sendSameFirst) {
      this.unanswered = undefined;
      this.waiting ??= { document, since: this.now() };
    }
    this.show({ status: "failed", error: failure.error });
    // The user may sign in again in another tab.
    if (failure.sendSameFirst) this.sendAfter(AUTOSAVE_RETRY_MS);
    // The newer document may be the one that corrects what was refused.
    else if (newer) this.schedule();
  }
}

/**
 * Starts the autosave of one open document.
 *
 * @param options - How to save and whom to tell.
 * @returns The controller.
 */
export function createAutosave<T>(options: AutosaveOptions<T>): Autosave<T> {
  return new AutosaveController(options);
}
