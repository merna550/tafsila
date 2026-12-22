/** Incoming request port: the public write path, the cleanup of expired requests and the owner side (list, accept, decline). */
import type { ListRequestsQuery } from "@tafsila/schemas";
import type { AuthContext } from "./token-verifier";

/** What the public form sends once the use case has checked it. */
export interface NewIncomingRequest {
  /** Id chosen by the API; the photo folder is named after it. */
  readonly id: string;
  /** The workshop's link name. */
  readonly slug: string;
  readonly name: string;
  /** E.164. */
  readonly phone: string;
  readonly piece: string;
  readonly note: string | null;
  /** Date as `YYYY-MM-DD`. */
  readonly neededBy: string | null;
  readonly measurements: Readonly<Record<string, number>> | null;
  /** File extensions of the photos the browser will upload (`jpg`, `png`, `webp`), in order. */
  readonly photoExtensions: readonly string[];
}

/** A stored request: whose it is and the object paths the photos must be uploaded to. */
export interface StoredIncomingRequest {
  readonly id: string;
  readonly ownerId: string;
  readonly photoPaths: readonly string[];
}

/** A request whose time is up. */
export interface ExpiredRequest {
  readonly id: string;
  readonly ownerId: string;
}

/** A request as the owner side reads it, with the stored photo paths (they never leave the API). */
export interface OwnerRequest {
  readonly id: string;
  readonly name: string;
  /** E.164. */
  readonly phone: string;
  readonly piece: string;
  readonly note: string | null;
  readonly neededBy: string | null;
  /** Millimetres. */
  readonly measurements: Readonly<Record<string, number>> | null;
  readonly status: "new" | "accepted" | "declined";
  readonly createdAt: string;
  readonly photoPaths: readonly string[];
}

/** One page of the owner's requests with the count of new ones (the badge). */
export interface OwnerRequestPage {
  readonly items: OwnerRequest[];
  readonly total: number;
  readonly newCount: number;
}

/** What the owner decides when accepting. */
export interface AcceptDecision {
  readonly pricePiastres: number;
  readonly depositPiastres: number;
  /** Date as `YYYY-MM-DD`; the request's needed-by date when absent. */
  readonly dueDate: string | null;
  /** The new order's notes (the client's note and sizes). */
  readonly notes: string | null;
}

/** What one accept created. */
export interface AcceptedRequest {
  readonly orderId: string;
  readonly clientId: string;
  readonly clientCreated: boolean;
}

/** Stores and removes incoming requests; it runs as the API role and never as the public. */
export interface IncomingRequestRepository {
  /**
   * Stores a request for the workshop with the given link name.
   *
   * @param input - Checked request.
   * @returns The stored request, or undefined when the slug is unknown or its request link is off.
   * @throws {AppError} REQUESTS_LIMIT_REACHED when the workshop already got its daily maximum.
   */
  create(input: NewIncomingRequest): Promise<StoredIncomingRequest | undefined>;
  /**
   * Lists requests nobody accepted whose time is up.
   *
   * @param now - The current instant.
   * @param limit - Most rows to return.
   * @returns Their ids and owners, oldest expiry first.
   */
  listExpired(now: Date, limit: number): Promise<ExpiredRequest[]>;
  /**
   * Deletes requests that are still not accepted.
   *
   * @param ids - Request ids.
   * @returns How many rows went.
   */
  deleteMany(ids: readonly string[]): Promise<number>;
  /**
   * Lists the caller's requests, newest first, with the count of new unexpired ones.
   *
   * @param ctx - Verified caller.
   * @param query - Status filter and paging.
   * @returns One page.
   */
  listForOwner(ctx: AuthContext, query: ListRequestsQuery): Promise<OwnerRequestPage>;
  /**
   * Reads one of the caller's requests.
   *
   * @param ctx - Verified caller.
   * @param id - Request id.
   * @returns The request, or undefined when missing or not the caller's.
   */
  getForOwner(ctx: AuthContext, id: string): Promise<OwnerRequest | undefined>;
  /**
   * Marks a new request declined.
   *
   * @param ctx - Verified caller.
   * @param id - Request id.
   * @returns True when the request was new and is now declined; false when it was already handled or is not the caller's.
   */
  decline(ctx: AuthContext, id: string): Promise<boolean>;
  /**
   * Accepts a new request in one transaction: finds the client by phone or creates her, creates the order at "waiting
   * for deposit" with the deposit as its first payment, and marks the request accepted. Photos are copied by the caller.
   *
   * @param ctx - Verified caller (the owner is taken from here, never from the body).
   * @param id - Request id.
   * @param decision - Price, deposit, due date and notes.
   * @returns The new order and client, or undefined when the request is missing or not the caller's.
   * @throws {AppError} REQUEST_ALREADY_HANDLED when the request is not new (or its time is up).
   */
  accept(ctx: AuthContext, id: string, decision: AcceptDecision): Promise<AcceptedRequest | undefined>;
}
