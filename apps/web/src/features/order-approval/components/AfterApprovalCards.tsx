/** "What happens after approval": three static cards (specs locked, the order moves on, any change is a change request). */
import { Card } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** The three cards, by message key. */
const CARDS = ["frozen", "cutting", "change"] as const;

/**
 * The card with its three notes.
 *
 * @returns The card.
 */
export function AfterApprovalCards(): ReactElement {
  const t = useTranslations("orderApproval.after");
  return (
    <Card title={t("title")}>
      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
        {CARDS.map((name) => (
          <li key={name} className="rounded-md border border-border bg-background p-4">
            <strong className="block font-semibold text-text">{t(`${name}Title`)}</strong>
            <span className="mt-1 block text-sm text-muted">{t(`${name}Body`)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
