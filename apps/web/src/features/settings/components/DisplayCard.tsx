/** The "Display" card: language toggle and the unit choice (centimeters selected, inches disabled until they are supported). */
import { Badge, SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { AppLocale } from "@/shared/i18n";
import { LanguageToggle } from "./LanguageToggle";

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
 * Renders the display card.
 *
 * @param props - Current language and the selection handler.
 * @returns The card.
 */
export function DisplayCard({ current, onSelect }: Readonly<DisplayCardProps>): ReactElement {
  const t = useTranslations("settings.display");
  return (
    <section
      aria-labelledby="settings-display"
      className="flex flex-col gap-4 rounded-lg border border-transparent shadow-card bg-surface p-6"
    >
      <h2 id="settings-display" className="text-xl font-semibold text-text">
        {t("title")}
      </h2>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-text">{t("language")}</span>
        <LanguageToggle current={current} onSelect={onSelect} />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-text">{t("units")}</span>
        <SegmentedControl
          label={t("units")}
          value="cm"
          onChange={keepCm}
          options={[
            { value: "cm", label: t("centimeters") },
            {
              value: "in",
              disabled: true,
              label: (
                <>
                  {t("inches")}
                  <Badge className="ms-2">{t("soon")}</Badge>
                </>
              ),
            },
          ]}
        />
      </div>
    </section>
  );
}
