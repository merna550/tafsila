/** The plan note: workshop features are free until the beta (ADR-456). */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/**
 * Renders the note.
 *
 * @returns The note.
 */
export function PlanNote(): ReactElement {
  const t = useTranslations("settings.plan");
  return (
    <aside aria-labelledby="settings-plan" className="flex flex-col gap-1 rounded-lg bg-primary-soft p-6">
      <h2 id="settings-plan" className="text-xl font-semibold text-primary">
        {t("title")}
      </h2>
      <p className="text-base text-text">{t("description")}</p>
    </aside>
  );
}
