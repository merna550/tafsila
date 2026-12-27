/** The language choice: a segmented control of two options; the current one has `aria-pressed`. */
import { SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { AppLocale } from "@/shared/i18n";

/** Props for {@link LanguageToggle}. */
interface LanguageToggleProps {
  /** The current page language. */
  readonly current: AppLocale;
  /** Called with the language the person picked. */
  readonly onSelect: (locale: AppLocale) => void;
}

/**
 * Renders the toggle; each name is marked with its own `lang` so a screen reader pronounces it right.
 *
 * @param props - Current language and the selection handler.
 * @returns The toggle.
 */
export function LanguageToggle({ current, onSelect }: Readonly<LanguageToggleProps>): ReactElement {
  const t = useTranslations("settings.display");
  return (
    <SegmentedControl<AppLocale>
      label={t("language")}
      value={current}
      onChange={onSelect}
      options={[
        { value: "ar", label: <span lang="ar">{t("arabic")}</span> },
        { value: "en", label: <span lang="en">{t("english")}</span> },
      ]}
    />
  );
}
