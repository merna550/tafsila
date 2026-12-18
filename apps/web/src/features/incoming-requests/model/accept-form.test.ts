import { describe, expect, it } from "vitest";
import { checkAccept, EMPTY_ACCEPT } from "./accept-form";

describe("checkAccept", () => {
  it("asks for the price", () => {
    expect(checkAccept(EMPTY_ACCEPT)).toEqual({ problems: { price: "required" } });
  });

  it("turns pounds into piastres and leaves out an empty deposit and due date", () => {
    expect(checkAccept({ ...EMPTY_ACCEPT, price: "1500" })).toEqual({ input: { pricePiastres: 150_000 } });
  });

  it("reads Arabic digits and keeps the deposit and the due date", () => {
    expect(checkAccept({ price: "١٥٠٠", deposit: "500", dueDate: "2027-01-15" })).toEqual({
      input: { pricePiastres: 150_000, depositPaidPiastres: 50_000, dueDate: "2027-01-15" },
    });
  });

  it("refuses a deposit above the price and text that is not an amount", () => {
    expect(checkAccept({ ...EMPTY_ACCEPT, price: "100", deposit: "200" })).toEqual({
      problems: { deposit: "tooHigh" },
    });
    expect(checkAccept({ ...EMPTY_ACCEPT, price: "abc", deposit: "1x" })).toEqual({
      problems: { price: "invalid", deposit: "invalid" },
    });
  });
});
