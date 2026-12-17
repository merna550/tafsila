/** The disabled marketplace card: publishing in the market is not available yet. */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/**
 * Renders the card with its disabled button.
 *
 * @returns The card.
 */
export function MarketCard(): ReactElement {
  const t = useTranslations("workshopProfile.market");
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed border-border p-6">
      <div>
        <h2 className="text-lg font-bold">{t("title")}</h2>
        <p className="text-muted">{t("text")}</p>
      </div>
      <Button type="button" variant="secondary" disabled>
        {t("action")}
      </Button>
    </section>
  );
}
