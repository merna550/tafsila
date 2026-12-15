/** WhatsApp click-to-chat links (FR-WS-11): no network call, the person presses send in WhatsApp. */
import { isE164Phone } from "./phone";

/** Longest message text accepted, which keeps the link far below browser URL limits. */
export const WHATSAPP_TEXT_MAX = 2000;

/** Base of every WhatsApp click-to-chat link. */
const WHATSAPP_BASE = "https://wa.me/";

/**
 * Builds a `wa.me` link that opens WhatsApp with the message ready to send.
 *
 * @param phone - Stored E.164 number, or null to let WhatsApp ask for the contact.
 * @param text - The message; must not be blank and at most {@link WHATSAPP_TEXT_MAX} characters.
 * @returns The link, with the text URL-encoded.
 * @throws {RangeError} when the phone is not E.164, or the text is blank or too long.
 * @example
 * buildWhatsAppLink("+201012345678", "Hi"); // "https://wa.me/201012345678?text=Hi"
 */
export function buildWhatsAppLink(phone: string | null, text: string): string {
  if (phone !== null && !isE164Phone(phone)) throw new RangeError("WhatsApp phone must be E.164");
  if (text.trim().length === 0) throw new RangeError("WhatsApp text is empty");
  if (text.length > WHATSAPP_TEXT_MAX) throw new RangeError("WhatsApp text is too long");
  const digits = phone === null ? "" : phone.slice(1);
  return `${WHATSAPP_BASE}${digits}?text=${encodeURIComponent(text)}`;
}
