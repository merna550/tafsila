/** The "Workshop" card: points to the profile page where the workshop's name, logo and request link are edited. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/**
 * Renders the card with the link to the workshop profile.
 *
 * @returns The card.
 */
export function WorkshopCard(): ReactElement {
  const t = useTranslations("settings.workshop");
  return (
    <section
      aria-labelledby="settings-workshop"
      className="flex flex-col gap-3 rounded-lg border border-transparent shadow-card bg-surface p-6"
    >
      <h2 id="settings-workshop" className="text-xl font-semibold text-text">
        {t("title")}
      </h2>
      <p className="text-base text-muted">{t("description")}</p>
      <div>
        <Link
          href="/profile"
          className="inline-flex min-h-11 items-center font-semibold text-primary underline"
        >
          {t("open")}
        </Link>
      </div>
    </section>
  );
}
