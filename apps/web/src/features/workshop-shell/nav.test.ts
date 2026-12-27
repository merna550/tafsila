import { describe, expect, it } from "vitest";
import { isWorkshopPath, workshopSections } from "./nav";

describe("workshop nav", () => {
  it("takes every path from the app's existing nav items, plus the requests entry that opens the drawer on the orders page", () => {
    const hrefs = workshopSections(false).flatMap((section) => section.items.map((item) => item.href));
    expect(hrefs).toEqual([
      "/home",
      "/orders",
      "/orders?requests=1",
      "/clients",
      "/size-charts",
      "/stock",
      "/payments",
      "/reports",
      "/designs",
      "/profile",
      "/settings",
    ]);
  });

  it("adds admin to the account section for admins only", () => {
    const account = (admin: boolean) =>
      workshopSections(admin).find((s) => s.key === "account")?.items.length;
    expect([account(false), account(true)]).toEqual([2, 3]);
  });

  it("lists payments and reports under its own money section and counts /payments as workshop", () => {
    const money = workshopSections(false).find((s) => s.key === "money");
    expect(money?.items.map((item) => item.href)).toEqual(["/payments", "/reports"]);
    expect(isWorkshopPath("/payments")).toBe(true);
    expect(isWorkshopPath("/reports")).toBe(true);
    expect(isWorkshopPath("/reports/abc/print")).toBe(true);
  });

  it("treats /clients and what is below it as the workshop area", () => {
    expect(isWorkshopPath("/clients")).toBe(true);
    expect(isWorkshopPath("/clients/abc/measurements/new")).toBe(true);
    expect(isWorkshopPath("/clientsx")).toBe(false);
  });

  it("counts /designs and what is below it as workshop paths", () => {
    expect(isWorkshopPath("/designs")).toBe(true);
    expect(isWorkshopPath("/designs/new/photos")).toBe(true);
    expect(isWorkshopPath("/designs/abc/pattern")).toBe(true);
    expect(isWorkshopPath("/designsx")).toBe(false);
  });

  it("counts /settings and /admin (and below) as workshop paths", () => {
    expect(isWorkshopPath("/settings")).toBe(true);
    expect(isWorkshopPath("/admin/users")).toBe(true);
    expect(isWorkshopPath("/admin/fabrics/new")).toBe(true);
    expect(isWorkshopPath("/administrator")).toBe(false);
  });
});
