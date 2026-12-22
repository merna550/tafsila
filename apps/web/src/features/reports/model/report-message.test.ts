import { incomeReport, measurementCardReport, statementReport } from "@tafsila/test-fixtures";
import { WHATSAPP_TEXT_MAX } from "@tafsila/utils";
import { describe, expect, it } from "vitest";
import en from "@messages/en.json";
import ar from "@messages/ar.json";
import { reportMessageText, type MessageContext } from "./report-message";

/**
 * Builds a context that fills the real messages' placeholders.
 *
 * @param messages - The `reports.message` messages of one language.
 * @param locale - The language.
 * @returns The context.
 */
function context(messages: Record<string, string>, locale: "ar" | "en"): MessageContext {
  return {
    locale,
    money: (piastres) => `${String(piastres / 100)} EGP`,
    t: (key, values) =>
      Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), messages[key] ?? ""),
  };
}

describe("reportMessageText", () => {
  const ctx = context(en.reports.message, "en");

  it("a statement with money left names total, paid and remaining", () => {
    const text = reportMessageText(statementReport, "2026/007", ctx);
    expect(text).toContain("Atelier Marna");
    expect(text).toContain("2026/007");
    expect(text).toContain("Salma Abdelrahman");
    expect(text).toContain("Total 10500 EGP, paid 7500 EGP, remaining 3000 EGP");
  });

  it("a statement with nothing left leaves the remaining out", () => {
    const paid = {
      ...statementReport,
      totals: { pricePiastres: 100, paidPiastres: 100, paidInPeriodPiastres: 100, remainingPiastres: 0 },
    };
    expect(reportMessageText(paid, "2026/008", ctx)).not.toContain("remaining");
  });

  it("writes the card and the income", () => {
    expect(reportMessageText(measurementCardReport, "2026/009", ctx)).toContain("Measurement card 2026/009");
    expect(reportMessageText(incomeReport, "2026/010", ctx)).toContain("Collected 30000 EGP");
  });

  it("works in Arabic and stays within the WhatsApp limit", () => {
    const text = reportMessageText(statementReport, "2026/007", context(ar.reports.message, "ar"));
    expect(text).toContain("كشف حساب");
    expect(text.length).toBeLessThan(WHATSAPP_TEXT_MAX);
  });

  it("leaves the totals out when that part is switched off", () => {
    const off = { ...statementReport, totals: null };
    expect(reportMessageText(off, "2026/011", ctx)).not.toContain("Total");
  });
});
