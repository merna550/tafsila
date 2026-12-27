import { describe, expect, it } from "vitest";
import { ADMIN_NAV_ITEM, isActive, NAV_ITEMS } from "./nav-items";

describe("isActive", () => {
  it("is true on the page and below it, and false for a longer name", () => {
    expect(isActive("/clients", "/clients")).toBe(true);
    expect(isActive("/clients/abc", "/clients")).toBe(true);
    expect(isActive("/clientsx", "/clients")).toBe(false);
  });
});

describe("NAV_ITEMS", () => {
  it("lists my designs and keeps the admin entry apart", () => {
    expect(NAV_ITEMS.map((item) => item.href)).toContain("/designs");
    expect(NAV_ITEMS).not.toContain(ADMIN_NAV_ITEM);
  });
});
