/** The "Display" section: language toggle and the unit choice (centimeters selected, inches disabled until they are supported). */
import { SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { AppLocale } from "@/shared/i18n";
import { LanguageToggle } from "./LanguageToggle";
import { SettingsRow, SettingsSection } from "./SettingsSection";

/**
 * Picking a unit does nothing yet: centimeters is the only unit (inches is disabled until supported).
 */
function keepCm(): void {
  // Intentionally empty.
}

/** Props for {@link DisplayCard}. */
interface DisplayCardProps {
  /** The current page language. */
  readonly current: AppLocale;
  /** Called with the language the person picked. */
  readonly onSelect: (locale: AppLocale) => void;
}

/**
 * Renders the display section.
 *
 * @param props - Current language and the selection handler.
 * @returns The section.
 */
export function DisplayCard({ current, onSelect }: Readonly<DisplayCardProps>): ReactElement {
  const t = useTranslations("settings.display");
  return (
    <SettingsSection id="settings-display" title={t("title")} description={t("subtitle")}>
      <SettingsRow title={t("language")} hint={t("languageHint")}>
        <LanguageToggle current={current} onSelect={onSelect} />
      </SettingsRow>
      <SettingsRow title={t("units")} hint={t("unitsHint")}>
        <SegmentedControl
          label={t("units")}
          value="cm"
          onChange={keepCm}
          options={[
            { value: "cm", label: t("centimeters") },
            { value: "in", disabled: true, label: t("inches") },
          ]}
        />
      </SettingsRow>
    </SettingsSection>
  );
}
