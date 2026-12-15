/** Hook that renders a ready WhatsApp message and its wa.me link in the current language. */
import { buildWhatsAppLink } from "@tafsila/utils";
import { useTranslations } from "next-intl";
import {
  renderWhatsAppMessage,
  type WhatsAppTemplate,
  type WhatsAppTranslator,
  type WhatsAppValues,
} from "./templates";

/** A rendered message and the link that opens WhatsApp with it. */
export interface WhatsAppMessage {
  text: string;
  /** Link for a stored E.164 phone, or null to let WhatsApp ask for the contact. */
  link: (phone: string | null) => string;
}

/**
 * Returns a function that renders a message kind with its values.
 *
 * @returns `(kind, values) => { text, link(phone) }`.
 */
export function useWhatsAppMessage(): <K extends WhatsAppTemplate>(
  kind: K,
  values: WhatsAppValues<K>,
) => WhatsAppMessage {
  // next-intl types keys per message file; the renderer checks the placeholders itself.
  const t = useTranslations("whatsapp.templates") as unknown as WhatsAppTranslator;
  return (kind, values) => {
    const text = renderWhatsAppMessage(t, kind, values);
    return { text, link: (phone) => buildWhatsAppLink(phone, text) };
  };
}
