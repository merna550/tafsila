import { describe, expect, it } from "vitest";
import type { OrderApprovalRepository } from "../ports/order-approval-repository";
import type { OrderRepository } from "../ports/order-repository";
import type { AuthContext } from "../ports/token-verifier";
import { createOrderApproval, type OrderApprovalDeps } from "./order-approvals";

const CTX = { userId: "user-a", claims: { sub: "user-a" } } as unknown as AuthContext;

/**
 * Builds deps whose order repository answers the edit check as told; creating a link is recorded.
 *
 * @param canEdit - Whether the caller may edit the order.
 * @param approvalStatus - The status of the order's live link, or null.
 * @returns The deps and the list of created links.
 */
function depsFor(
  canEdit: boolean,
  approvalStatus: string | null = null,
): { deps: OrderApprovalDeps; created: string[] } {
  const created: string[] = [];
  const orders = {
    canEdit: () => Promise.resolve(canEdit),
    get: () => Promise.resolve({ approvalStatus }),
  } as unknown as OrderRepository;
  const orderApprovals = {
    create: (orderId: string) => {
      created.push(orderId);
      return Promise.resolve({ expiresAt: new Date("2027-02-01T00:00:00Z") });
    },
  } as unknown as OrderApprovalRepository;
  return {
    created,
    deps: {
      orders,
      orderApprovals,
      stock: {} as OrderApprovalDeps["stock"],
      versions: {} as OrderApprovalDeps["versions"],
      orderPhotoStorage: {} as OrderApprovalDeps["orderPhotoStorage"],
      clock: { now: () => new Date("2027-01-01T00:00:00Z") },
      requestLinkPublicEnabled: true,
      appUrl: "https://tafsila.test",
    },
  };
}

describe("createOrderApproval", () => {
  it("makes the link when the caller may edit the order", async () => {
    const { deps, created } = depsFor(true);
    const link = await createOrderApproval(deps, CTX, "order-1");
    expect(link.url).toMatch(/^https:\/\/tafsila\.test\/a\/[A-Za-z0-9_-]{22}$/);
    expect(created).toEqual(["order-1"]);
  });

  it("answers not found and makes nothing when the caller can read but not edit the order", async () => {
    const { deps, created } = depsFor(false);
    await expect(createOrderApproval(deps, CTX, "order-1")).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(created).toEqual([]);
  });

  it("answers ORDER_ALREADY_APPROVED and makes nothing when the live link is approved", async () => {
    const { deps, created } = depsFor(true, "approved");
    await expect(createOrderApproval(deps, CTX, "order-1")).rejects.toMatchObject({
      code: "ORDER_ALREADY_APPROVED",
    });
    expect(created).toEqual([]);
  });

  it("still makes a new link while the live link is waiting", async () => {
    const { deps, created } = depsFor(true, "opened");
    await createOrderApproval(deps, CTX, "order-1");
    expect(created).toEqual(["order-1"]);
  });
});
