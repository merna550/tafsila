/** The rule behind "a change after approval needs a new approval" (FR-WS-20, ADR-452): which fields are locked and when they are. */
import { APPROVED_LOCKED_FIELDS, type Order } from "@tafsila/schemas";
import { AppError } from "./errors";

/** The locked fields as the order holds them. */
type LockedValues = Partial<Record<(typeof APPROVED_LOCKED_FIELDS)[number], unknown>>;

/**
 * Refuses a change to a locked field while the order's live approval link is approved. A value equal to the current one is
 * not a change.
 *
 * @param current - The order as it is now.
 * @param patch - The fields about to be set.
 * @throws {AppError} CHANGE_REQUEST_REQUIRED.
 */
export function assertNoLockedChange(current: Order, patch: LockedValues): void {
  if (current.approvalStatus !== "approved") return;
  const now: LockedValues = current;
  const changed = APPROVED_LOCKED_FIELDS.some(
    (field) => patch[field] !== undefined && patch[field] !== now[field],
  );
  if (changed) throw new AppError("CHANGE_REQUEST_REQUIRED");
}
