import { describe, expect, it } from "vitest";
import { firstKind, firstName, isKindAvailable, kindOptions } from "./target";

describe("whatsapp target model", () => {
  it("offers a kind only when its values are present", () => {
    const values = { stage: "Sewing", remaining: "", date: "20 Dec", time: "" };
    expect(isKindAvailable("stageUpdate", values)).toBe(true);
    expect(isKindAvailable("paymentReminder", values)).toBe(false);
    expect(isKindAvailable("fittingAppointment", values)).toBe(false);
  });

  it("lists the kinds in display order and picks the first available one", () => {
    const values = { remaining: "500" };
    expect(kindOptions(values).map((option) => option.kind)).toEqual([
      "stageUpdate",
      "paymentReminder",
      "fittingAppointment",
    ]);
    expect(firstKind(values)).toBe("paymentReminder");
    expect(firstKind({})).toBe("stageUpdate");
  });

  it("greets by the first name", () => {
    expect(firstName("نورا حسين")).toBe("نورا");
    expect(firstName("Nora")).toBe("Nora");
  });

  it("offers the receipt alone on a receipt target, and never on another", () => {
    const receipt = { receiptAmount: "500 EGP", receiptDate: "14 December", receiptRemaining: "0 EGP" };
    expect(kindOptions(receipt)).toEqual([{ kind: "paymentReceipt", available: true }]);
    expect(firstKind(receipt)).toBe("paymentReceipt");
    expect(kindOptions({ stage: "Sewing" }).map((option) => option.kind)).not.toContain("paymentReceipt");
    expect(isKindAvailable("paymentReceipt", { receiptAmount: "500 EGP" })).toBe(false);
  });
});
