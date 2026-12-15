import { describe, expect, it } from "vitest";
import { buildWhatsAppLink, WHATSAPP_TEXT_MAX } from "./whatsapp";

describe("buildWhatsAppLink", () => {
  it("builds a wa.me link with the digits and the encoded text", () => {
    const link = buildWhatsAppLink("+201012345678", "أهلًا منى");
    expect(link.startsWith("https://wa.me/201012345678?text=%D8%A3")).toBe(true);
    expect(decodeURIComponent(link.split("?text=")[1] ?? "")).toBe("أهلًا منى");
  });

  it("opens the contact picker when there is no phone", () => {
    expect(buildWhatsAppLink(null, "Hi")).toBe("https://wa.me/?text=Hi");
  });

  it.each(["01012345678", "+20", ""])("refuses the phone %j", (phone) => {
    expect(() => buildWhatsAppLink(phone, "Hi")).toThrow(RangeError);
  });

  it("refuses a blank text", () => {
    expect(() => buildWhatsAppLink("+201012345678", "  ")).toThrow(RangeError);
  });

  it("round-trips a long text with reserved characters", () => {
    const text = "م&#?+\n".repeat(WHATSAPP_TEXT_MAX / 6) + "ا".repeat(WHATSAPP_TEXT_MAX % 6);
    expect(text).toHaveLength(WHATSAPP_TEXT_MAX);
    const link = buildWhatsAppLink("+201012345678", text);
    expect(decodeURIComponent(link.split("?text=")[1] ?? "")).toBe(text);
  });

  it("refuses a text over the limit", () => {
    expect(() => buildWhatsAppLink(null, "a".repeat(WHATSAPP_TEXT_MAX + 1))).toThrow(RangeError);
  });
});
