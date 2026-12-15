/** Client repository port: stores the signed-in user's clients. Every method acts for `ctx` only (RLS in the database). */
import type {
  Client,
  CreateClientInput,
  ImportClientRow,
  ListClientsQuery,
  Page,
  UpdateClientInput,
} from "@tafsila/schemas";
import type { AuthContext } from "./token-verifier";

/** Stores and reads the caller's clients. Another user's row behaves as if it did not exist. */
export interface ClientRepository {
  /**
   * Creates a client owned by the caller (any owner in the input is ignored).
   *
   * @param ctx - Verified caller.
   * @param input - Client fields; `phone` is already E.164 (the service normalised it).
   * @throws {AppError} CLIENT_PHONE_TAKEN when the caller has another client with that phone.
   * @returns The stored client.
   */
  create(ctx: AuthContext, input: CreateClientInput): Promise<Client>;
  /**
   * Lists the caller's clients, newest first, each with its summary (sets, orders, balance).
   *
   * @param ctx - Verified caller.
   * @param query - Name or phone search, optional `filter` (open, owes, old_measurements) and paging.
   * @returns One page with the total.
   */
  list(ctx: AuthContext, query: ListClientsQuery): Promise<Page<Client>>;
  /**
   * Counts the caller's clients (plan limits).
   *
   * @param ctx - Verified caller.
   * @returns How many clients the caller has.
   */
  count(ctx: AuthContext): Promise<number>;
  /**
   * Reads one client.
   *
   * @param ctx - Verified caller.
   * @param id - Client id.
   * @returns The client, or undefined when missing or not the caller's.
   */
  get(ctx: AuthContext, id: string): Promise<Client | undefined>;
  /**
   * Changes name, notes, phone, area and/or tags (`phone` already E.164; null clears).
   *
   * @param ctx - Verified caller.
   * @param id - Client id.
   * @param patch - Fields to change.
   * @returns The updated client, or undefined when missing or not the caller's.
   * @throws {AppError} CLIENT_PHONE_TAKEN when another client of the caller has that phone.
   */
  update(ctx: AuthContext, id: string, patch: UpdateClientInput): Promise<Client | undefined>;
  /**
   * Deletes a client; its measurement sets go with it.
   *
   * @param ctx - Verified caller.
   * @param id - Client id.
   * @returns True when a row was deleted.
   */
  remove(ctx: AuthContext, id: string): Promise<boolean>;
  /**
   * Tells which of the given phones the caller already has on a client.
   *
   * @param ctx - Verified caller.
   * @param phones - Normalised E.164 phones.
   * @returns The subset that exists.
   */
  existingPhones(ctx: AuthContext, phones: readonly string[]): Promise<ReadonlySet<string>>;
  /**
   * Creates many clients in one statement; a phone the caller already has (also one added a moment ago in
   * another request) is skipped, not an error.
   *
   * @param ctx - Verified caller.
   * @param rows - Rows with a normalised phone.
   * @returns The created client id by phone; phones that are not in it were skipped.
   */
  importMany(ctx: AuthContext, rows: readonly ImportClientRow[]): Promise<ReadonlyMap<string, string>>;
}
