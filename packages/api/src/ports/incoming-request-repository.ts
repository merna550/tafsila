/** Incoming request port: the public write path and the cleanup of expired requests. Owners read through RLS in a later issue. */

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
}
