/** The plan row: workshop features are free until the beta (ADR-456), with a "free" badge. */
import { Badge } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { SettingsRow } from "./SettingsSection";

/**
 * Renders the row.
 *
 * @returns The row.
 */
export function PlanNote(): ReactElement {
  const t = useTranslations("settings.plan");
  return (
    <SettingsRow title={t("title")} hint={t("description")}>
      <Badge tone="success">{t("badge")}</Badge>
    </SettingsRow>
  );
}
