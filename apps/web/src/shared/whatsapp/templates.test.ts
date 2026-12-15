import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { MESSAGES } from "../i18n/testing";
import {
  renderWhatsAppMessage,
  WHATSAPP_TEMPLATES,
  type WhatsAppTemplate,
  type WhatsAppTranslator,
} from "./templates";

const KINDS = Object.keys(WHATSAPP_TEMPLATES) as WhatsAppTemplate[];
const LOCALES = ["ar", "en"] as const;

/**
 * Builds a translator bound to `whatsapp.templates`.
 *
 * @param locale - Language.
 * @returns The translator.
 */
function translator(locale: (typeof LOCALES)[number]): WhatsAppTranslator {
  return createTranslator({
    locale,
    messages: MESSAGES[locale],
    namespace: "whatsapp.templates",
  }) as unknown as WhatsAppTranslator;
}

/**
 * Makes values for a kind: each placeholder gets a unique marker.
 *
 * @param kind - Message kind.
 * @returns The values.
 */
function fixture(kind: WhatsAppTemplate): Record<string, string> {
  return Object.fromEntries(WHATSAPP_TEMPLATES[kind].map((name) => [name, `<${name}>`]));
}

describe("WhatsApp templates", () => {
  for (const locale of LOCALES) {
    for (const kind of KINDS) {
      it(`renders ${kind} in ${locale} with every value and no leftovers`, () => {
        const values = fixture(kind);
        const text = renderWhatsAppMessage(translator(locale), kind, values as never);
        for (const value of Object.values(values)) expect(text).toContain(value);
        expect(text).not.toMatch(/[{}]|undefined|NaN/);
      });

      it(`keeps the ${kind} placeholders of ${locale} equal to the typed list`, () => {
        const raw = (MESSAGES[locale].whatsapp.templates as Record<string, string>)[kind] ?? "";
        const found = [...raw.matchAll(/\{(\w+)\}/g)]
          .map((m) => m[1] ?? "")
          .sort((a, b) => a.localeCompare(b));
        expect(found).toEqual([...WHATSAPP_TEMPLATES[kind]].sort((a, b) => a.localeCompare(b)));
      });
    }
  }

  it("fails naming the key when a value is missing or empty", () => {
    for (const kind of KINDS) {
      for (const name of WHATSAPP_TEMPLATES[kind]) {
        const missing = fixture(kind);
        delete missing[name];
        expect(() => renderWhatsAppMessage(translator("ar"), kind, missing as never)).toThrow(name);
        expect(() =>
          renderWhatsAppMessage(translator("en"), kind, { ...fixture(kind), [name]: "" } as never),
        ).toThrow(TypeError);
      }
    }
  });
});
