/** The "Display" card: language toggle and the unit choice (centimeters selected, inches disabled until they are supported). */
import { Badge } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { AppLocale } from "@/shared/i18n";
import { LanguageToggle } from "./LanguageToggle";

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
        <div className="flex max-w-sm gap-1 rounded-md bg-bg p-1">
          <span
            aria-current="true"
            className="flex min-h-11 flex-1 items-center justify-center rounded-sm bg-surface text-sm font-semibold text-text shadow-card"
          >
            {t("centimeters")}
          </span>
          <button
            type="button"
            disabled
            className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-sm text-sm font-semibold text-muted disabled:cursor-not-allowed"
          >
            {t("inches")}
            <Badge>{t("soon")}</Badge>
          </button>
        </div>
      </div>
    </section>
  );
}
