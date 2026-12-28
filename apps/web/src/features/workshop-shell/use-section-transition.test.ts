import { describe, expect, it } from "vitest";
import { nextSectionState, sectionOf } from "./use-section-transition";

describe("section transition", () => {
  it("takes the first path segment as the section", () => {
    expect(sectionOf("/orders/123")).toBe("orders");
    expect(sectionOf("/")).toBe("");
  });

  it("does not switch inside one section, and switches to another", () => {
    const start = { section: "orders", switched: false };
    expect(nextSectionState(start, "/orders/abc")).toBe(start);
    expect(nextSectionState(start, "/clients")).toEqual({ section: "clients", switched: true });
  });
});
