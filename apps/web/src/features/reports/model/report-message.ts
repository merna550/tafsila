/** The text of the WhatsApp message that carries a report's key numbers (ADR-454: WhatsApp links cannot attach a PDF). */
import type { ReportData } from "@tafsila/schemas";
import { WHATSAPP_TEXT_MAX } from "@tafsila/utils";
import { formatCairoDayYear, type DateLocale } from "@/shared/format";

/** The messages of `reports.message`, one per kind (the statement has one with the remaining amount and one without totals). */
export type MessageKey = "statement" | "statementOwing" | "statementPlain" | "card" | "income";

/** What the text needs from the page: the language, the money writer and the translator of the `reports.message` messages. */
export interface MessageContext {
  /** Page language. */
  readonly locale: DateLocale;
  /** Writes piastres as money text. */
  readonly money: (piastres: number) => string;
  /** Translates a key of `reports.message` with values. */
  readonly t: (key: MessageKey, values: Readonly<Record<string, string>>) => string;
}

/**
 * Names the figures of a report, as values for the message of its kind.
 *
 * @param report - The report data.
 * @param ctx - Language and writers.
 * @returns The key of the message and its values (the plain message when the totals are switched off).
 */
function figures(report: ReportData, ctx: MessageContext): { key: MessageKey; values: Record<string, string> } {
  if (report.kind === "client_statement") {
    const totals = report.totals;
    if (totals === null) return { key: "statementPlain", values: {} };
    return {
      key: totals.remainingPiastres > 0 ? "statementOwing" : "statement",
      values: {
        total: ctx.money(totals.pricePiastres),
        paid: ctx.money(totals.paidPiastres),
        remaining: ctx.money(totals.remainingPiastres),
      },
    };
  }
  if (report.kind === "measurement_card") return { key: "card", values: {} };
  return { key: "income", values: { collected: report.totals ? ctx.money(report.totals.collectedPiastres) : "" } };
}

/**
 * Writes the message: workshop, report number and period, who it is for, and the totals.
 *
 * @param report - The report data.
 * @param number - The number the report was issued under.
 * @param ctx - Language and writers.
 * @returns The text, at most `WHATSAPP_TEXT_MAX` characters.
 */
export function reportMessageText(report: ReportData, number: string, ctx: MessageContext): string {
  const { key, values } = figures(report, ctx);
  const text = ctx.t(key, {
    ...values,
    workshop: report.header.name,
    number,
    client: report.kind === "workshop_income" ? "" : report.client.name,
    from: formatCairoDayYear(report.from, ctx.locale),
    to: formatCairoDayYear(report.to, ctx.locale),
  });
  return text.slice(0, WHATSAPP_TEXT_MAX);
}
