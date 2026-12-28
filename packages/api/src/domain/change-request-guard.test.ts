import type { Order } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { assertNoLockedChange } from "./change-request-guard";
import { ERROR_CATALOGUE } from "./errors";

/** The message of the CHANGE_REQUEST_REQUIRED error. */
const REQUIRED = ERROR_CATALOGUE.CHANGE_REQUEST_REQUIRED.messageEn;

const ITEM = "00000000-0000-4000-8000-0000000000d1";
const OTHER = "00000000-0000-4000-8000-0000000000d2";

/** An approved order with a linked fabric and no lining link. */
const approved = {
  approvalStatus: "approved",
  fabricNote: "Satin",
  fabricItemId: ITEM,
  liningNote: "Cotton",
  liningItemId: null,
} as Order;

describe("assertNoLockedChange stock links", () => {
  it("refuses another fabric or lining item on an approved order", () => {
    expect(() => assertNoLockedChange(approved, { fabricItemId: OTHER })).toThrow(REQUIRED);
    expect(() => assertNoLockedChange(approved, { liningItemId: OTHER })).toThrow(REQUIRED);
  });

  it("refuses clearing a link", () => {
    expect(() => assertNoLockedChange(approved, { fabricItemId: null })).toThrow(REQUIRED);
  });

  it("lets the same id, a missing id and a null on an unlinked field through", () => {
    expect(() => assertNoLockedChange(approved, { fabricItemId: ITEM })).not.toThrow();
    expect(() => assertNoLockedChange(approved, {})).not.toThrow();
    expect(() => assertNoLockedChange(approved, { liningItemId: null })).not.toThrow();
  });

  it("lets an order that is not approved change its link", () => {
    expect(() =>
      assertNoLockedChange({ ...approved, approvalStatus: null }, { fabricItemId: OTHER }),
    ).not.toThrow();
  });
});
