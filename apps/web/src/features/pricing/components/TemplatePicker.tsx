/** "Start from a template": picks a saved set of cost lines and margin; hidden when there are none. */
import type { PriceTemplate } from "@tafsila/schemas";
import { Select } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";

/** Props for {@link TemplatePicker}. */
export interface TemplatePickerProps {
  /** The saved templates. */
  readonly templates: readonly PriceTemplate[];
  /** Called with the chosen template. */
  readonly onPick: (template: PriceTemplate) => void;
}

/**
 * Renders the picker.
 *
 * @param props - The templates and the handler.
 * @returns The select, or nothing without templates.
 */
export function TemplatePicker({ templates, onPick }: Readonly<TemplatePickerProps>): ReactElement | null {
  const t = useTranslations("pricing.template");
  const locale = useLocale() as AppLocale;
  if (templates.length === 0) return null;
  return (
    <Select
      aria-label={t("pick")}
      placeholder={t("pick")}
      dir={DIRECTION[locale]}
      value=""
      options={templates.map((template) => ({ value: template.id, label: template.name }))}
      onValueChange={(id) => {
        const chosen = templates.find((template) => template.id === id);
        if (chosen) onPick(chosen);
      }}
    />
  );
}
