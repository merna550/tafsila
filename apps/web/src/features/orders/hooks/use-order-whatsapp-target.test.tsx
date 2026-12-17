import type { Order } from "@tafsila/schemas";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import ar from "@messages/ar.json";
import en from "@messages/en.json";
import { isKindAvailable, type MessageKind } from "@/features/whatsapp-send";
import { useWhatsAppMessage } from "@/shared/whatsapp";
import { ORDER_DETAIL_DEFAULTS } from "../model/order-defaults";
import { useOrderWhatsAppTarget } from "./use-order-whatsapp-target";

const ORDER: Order = {
  ...ORDER_DETAIL_DEFAULTS,
  id: "o1",
  clientId: "c1",
  clientName: "Nora Hussein",
  title: "Bridal dress",
  stage: "sewing",
  pricePiastres: 450000,
  paidPiastres: 330000,
  dueDate: null,
  notes: null,
  nextAppointment: { at: "2026-12-20T09:00:00+02:00", kind: "fitting" },
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

/**
 * Renders every available message kind of an order, one per line, the way the dialog fills them.
 *
 * @param order - The order.
 * @param locale - Language.
 * @returns The lines, in kind order.
 */
function messages(order: Order, locale: "ar" | "en"): string[] {
  /**
   * Writes the lines inside the providers.
   *
   * @returns Text lines.
   */
  function Probe(): string {
    const target = useOrderWhatsAppTarget(order, "+201012345678");
    const render = useWhatsAppMessage();
    const kinds: MessageKind[] = ["stageUpdate", "paymentReminder", "fittingAppointment"];
    return kinds
      .filter((kind) => isKindAvailable(kind, target.values))
      .map(
        (kind) =>
          render(kind, {
            client: "Nora",
            piece: target.piece,
            workshop: "Atelier",
            stage: target.values.stage ?? "",
            remaining: target.values.remaining ?? "",
            date: target.values.date ?? "",
            time: target.values.time ?? "",
            amount: "",
          }).text,
      )
      .join("\n");
  }
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={locale === "ar" ? ar : en} timeZone="Africa/Cairo">
      <Probe />
    </NextIntlClientProvider>,
  );
  return html.replaceAll("&#x27;", "'").split("\n");
}

describe("useOrderWhatsAppTarget", () => {
  it("fills the name, piece, stage, amount and time in English", () => {
    const [stage, payment, fitting] = messages(ORDER, "en");
    expect(stage).toContain("Bridal dress");
    expect(stage).toContain(en.orders.stages.sewing);
    expect(payment).toContain("1,200");
    expect(fitting).toContain("Bridal dress");
    expect(fitting).toMatch(/9:00|09:00/);
  });

  it("fills the same in Arabic", () => {
    const [stage, payment, fitting] = messages(ORDER, "ar");
    expect(stage).toContain("Bridal dress");
    expect(stage).toContain(ar.orders.stages.sewing);
    expect(payment).toContain("1,200");
    expect(fitting).toContain("Bridal dress");
  });

  it("offers neither a reminder nor a fitting when nothing is owed and no fitting is set", () => {
    const lines = messages({ ...ORDER, paidPiastres: 450000, nextAppointment: null }, "en");
    expect(lines).toHaveLength(1);
  });
});
