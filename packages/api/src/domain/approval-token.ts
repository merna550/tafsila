/** The token of a client approval link (FR-WS-20): 128 random bits in the URL, only their SHA-256 in the database. No I/O besides the system random source. */
import { APPROVAL_TOKEN_LENGTH } from "@tafsila/schemas";

/** Random bytes of a token (128 bits). */
const TOKEN_BYTES = 16;

/**
 * Makes a new token: 128 random bits as 22 base64url characters.
 *
 * @returns The token to put in the link.
 * @example
 * newApprovalToken().length; // 22
 */
export function newApprovalToken(): string {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES))).toString("base64url");
  return token.slice(0, APPROVAL_TOKEN_LENGTH);
}

/**
 * Hashes a token the way the database stores it (SHA-256, lowercase hex). A lookup by hash needs no constant-time compare.
 *
 * @param token - Token from the link.
 * @returns 64 hex characters.
 */
export async function hashApprovalToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Buffer.from(digest).toString("hex");
}
