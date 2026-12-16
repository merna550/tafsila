import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { kindOptions } from "../model/target";
import { MessageDialogBody } from "./MessageDialogBody";

/**
 * Renders the body with a text and the kinds a target would offer.
 *
 * @param locale - Language of the messages.
 * @param noPhone - Whether the client has no phone.
 * @returns The HTML.
 */
function body(locale: "ar" | "en", noPhone: boolean): string {
  return renderWithIntl(
    <MessageDialogBody
      options={kindOptions({ stage: "Sewing" })}
      kind="stageUpdate"
      onKind={() => undefined}
      text="Hello Nora"
      onText={() => undefined}
      noPhone={noPhone}
      dir={locale === "ar" ? "rtl" : "ltr"}
    />,
    locale,
  );
}

describe("MessageDialogBody", () => {
  it("shows the three kinds, the chosen one pressed and the others disabled with a reason", () => {
    const html = body("en", false);
    expect(html).toContain("Stage update");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("Nothing is left to pay on this order");
    expect(html).toContain("This order has no fitting appointment");
    expect(html.match(/disabled=""/g)).toHaveLength(2);
  });

  it("shows the text in the preview bubble and in the text field", () => {
    expect(body("ar", false)).toContain('data-testid="whatsapp-preview"');
    expect(body("ar", false).match(/Hello Nora/g)).toHaveLength(2);
  });

  it("explains a missing phone in Arabic and English", () => {
    expect(body("ar", true)).toContain("لا يوجد رقم هاتف");
    expect(body("en", true)).toContain("no phone number");
    expect(body("en", false)).toContain("press send there");
  });
});
