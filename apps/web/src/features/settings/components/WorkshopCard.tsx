/** The "Workshop" section: a row that opens the profile page (name, logo, request link) and the plan row (workshop features are free until the beta, ADR-456). */
import { ButtonLink } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";
import { PlanNote } from "./PlanNote";
import { SettingsRow, SettingsSection } from "./SettingsSection";

/**
 * Renders the workshop section.
 *
 * @returns The section.
 */
export function WorkshopCard(): ReactElement {
  const t = useTranslations("settings.workshop");
  return (
    <SettingsSection id="settings-workshop" title={t("title")} description={t("subtitle")}>
      <SettingsRow title={t("fileTitle")} hint={t("description")}>
        <ButtonLink asChild variant="secondary">
          <Link href="/profile">{t("open")}</Link>
        </ButtonLink>
      </SettingsRow>
      <PlanNote />
    </SettingsSection>
  );
}
