import { describe, expect, it } from "vitest";
import { createOrderApprovalRepository } from "./order-approval-repository";
import type { WithApiRole, WithUser } from "./with-user";

const HASH = "f".repeat(64);
const NOTE = "الطول أقصر شوية";

/**
 * A door whose transaction throws a driver-like error that repeats its bound parameters.
 *
 * @returns A rejected promise.
 */
const failingDoor: WithApiRole = () =>
  Promise.reject(
    Object.assign(
      new Error(`select * from private.add_order_approval_note($1, $2, $3) params: ${HASH},${NOTE}`),
      {
        code: "XX000",
      },
    ),
  );

/**
 * The user door is never reached by these calls.
 *
 * @returns A rejected promise.
 */
const unusedUserDoor: WithUser = () => Promise.reject(new Error("unused"));

/** The repository under test. */
type Repo = ReturnType<typeof createOrderApprovalRepository>;

describe("order approval repository errors", () => {
  it.each([
    ["create", (r: ReturnType<typeof createOrderApprovalRepository>) => r.create("o", "a", HASH, new Date())],
    ["read", (r: ReturnType<typeof createOrderApprovalRepository>) => r.open(HASH, new Date())],
    ["approve", (r: ReturnType<typeof createOrderApprovalRepository>) => r.approve(HASH, new Date())],
    ["note", (r: ReturnType<typeof createOrderApprovalRepository>) => r.addNote(HASH, NOTE, new Date())],
    [
      "change request",
      (r: Repo) =>
        r.createChangeRequest({
          orderId: "o",
          actorId: "a",
          tokenHash: HASH,
          now: new Date(),
          reason: NOTE,
          changes: { pricePiastres: 1 },
          designId: null,
        }),
    ],
  ])("hides the token hash and the note when %s fails", async (_name, call) => {
    const error = await call(createOrderApprovalRepository(failingDoor, unusedUserDoor)).catch(
      (e: unknown) => e as Error,
    );
    expect(error).toBeInstanceOf(Error);
    const shown = `${(error as Error).message} ${JSON.stringify(error)} ${JSON.stringify((error as Error).cause)}`;
    expect(shown).not.toContain(HASH);
    expect(shown).not.toContain(NOTE);
    expect(((error as Error).cause as { code?: string }).code).toBe("XX000");
  });
});
