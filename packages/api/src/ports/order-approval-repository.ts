/** Order approval port: the client's approval link (FR-WS-20). It runs as the API role through the private database functions; the public never touches the table. */
import type { StoredApprovalSnapshot } from "@tafsila/schemas";

/** How far a link has got, as the client sees it. */
export type ApprovalState = "sent" | "opened" | "noted" | "approved";

/** A link that was just made. */
export interface CreatedApproval {
  readonly expiresAt: Date;
}

/** What the client's page reads from a live link. */
export interface OpenedApproval {
  readonly orderId: string;
  readonly ownerId: string;
  readonly status: ApprovalState;
  readonly snapshot: StoredApprovalSnapshot;
  readonly workshopName: string;
}

/**
 * Stores approvals and applies the client's steps. Every public step takes the token's hash and the clock value, and a wrong,
 * expired or superseded link gives `undefined` for all three: the caller cannot tell them apart.
 */
export interface OrderApprovalRepository {
  /**
   * Makes the link of an order: freezes its spec, supersedes the older link and writes the event. The caller has already read
   * the order as the signed-in user.
   *
   * @param orderId - Order id.
   * @param actorId - The signed-in user making the link.
   * @param tokenHash - SHA-256 hex of the token.
   * @param now - The clock value; the link lives 30 days from it.
   * @returns The expiry, or undefined when the order does not exist.
   */
  create(
    orderId: string,
    actorId: string,
    tokenHash: string,
    now: Date,
  ): Promise<CreatedApproval | undefined>;
  /**
   * Reads the link for the client's page and marks it opened the first time.
   *
   * @param tokenHash - SHA-256 hex of the token.
   * @param now - The clock value (expiry is judged against it).
   * @returns The snapshot and state, or undefined for a wrong, expired or superseded link.
   */
  open(tokenHash: string, now: Date): Promise<OpenedApproval | undefined>;
  /**
   * Approves once: freezes the link, writes the event and moves an order in `waiting_deposit` to `measuring`. Approving again changes nothing.
   *
   * @param tokenHash - SHA-256 hex of the token.
   * @param now - The clock value.
   * @returns `approved`, or undefined for a wrong, expired or superseded link.
   */
  approve(tokenHash: string, now: Date): Promise<ApprovalState | undefined>;
  /**
   * Stores the client's note (the last one wins). An approved link ignores it.
   *
   * @param tokenHash - SHA-256 hex of the token.
   * @param text - Checked note text.
   * @param now - The clock value.
   * @returns The state after the call (`noted`, or `approved` when the note was ignored), or undefined for a wrong link.
   */
  addNote(tokenHash: string, text: string, now: Date): Promise<ApprovalState | undefined>;
}
