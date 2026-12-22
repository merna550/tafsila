/** The ready WhatsApp messages of the workshop: which placeholders each kind needs, and a renderer that refuses a missing one. */

/** Every message kind with the placeholder names its text uses (the text lives in `messages/*.json` under `whatsapp.templates`). */
export const WHATSAPP_TEMPLATES = {
  stageUpdate: ["client", "piece", "stage", "workshop"],
  fittingAppointment: ["client", "piece", "date", "time", "workshop"],
  paymentReminder: ["client", "piece", "remaining", "workshop"],
  paymentReceipt: ["client", "piece", "amount", "date", "remaining", "workshop"],
  reportSent: ["client", "number", "workshop"],
  requestReply: ["client", "piece", "workshop"],
  requestAccept: ["client", "piece", "amount", "workshop"],
  requestDecline: ["client", "piece", "workshop"],
  approvalLink: ["client", "piece", "link", "workshop"],
  approvalReminder: ["client", "piece", "workshop"],
  teamInvite: ["member", "workshop", "role", "link"],
} as const;

/** A message kind. */
export type WhatsAppTemplate = keyof typeof WHATSAPP_TEMPLATES;

/** The values a kind needs, all prepared strings (money, dates and labels are formatted by the caller). */
export type WhatsAppValues<K extends WhatsAppTemplate> = Record<
  (typeof WHATSAPP_TEMPLATES)[K][number],
  string
>;

/** The part of next-intl's translator the renderer needs. */
export type WhatsAppTranslator = (key: string, values: Record<string, string>) => string;

/**
 * Renders one message, failing loudly when a value is missing or empty.
 *
 * @param t - Translator bound to `whatsapp.templates`.
 * @param kind - Which message.
 * @param values - Every placeholder of that kind as a non-empty string.
 * @returns The message text.
 * @throws {TypeError} naming the missing placeholder.
 */
export function renderWhatsAppMessage<K extends WhatsAppTemplate>(
  t: WhatsAppTranslator,
  kind: K,
  values: WhatsAppValues<K>,
): string {
  const given: Record<string, unknown> = values;
  for (const name of WHATSAPP_TEMPLATES[kind]) {
    const value = given[name];
    if (typeof value !== "string" || value.trim() === "") {
      throw new TypeError(`WhatsApp message "${kind}" is missing "${name}"`);
    }
  }
  return t(kind, values);
}
