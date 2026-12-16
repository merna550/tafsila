/** The linked-pattern card of an order page: which design and version, and links to open it, print it or project it. */
import { Button, Card } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/** Props for {@link OrderPatternCard}. */
interface OrderPatternCardProps {
  /** Linked design id, or null when the order has no pattern. */
  readonly designId: string | null;
  /** Linked version id. */
  readonly versionId: string | null;
  /** Design title once loaded. */
  readonly designTitle: string | undefined;
  /** Version number once loaded. */
  readonly versionNo: number | undefined;
}

/**
 * Renders the card; the three links go to the existing version, print and projector pages.
 *
 * @param props - The link and what loaded about it.
 * @returns The card.
 */
export function OrderPatternCard({
  designId,
  versionId,
  designTitle,
  versionNo,
}: Readonly<OrderPatternCardProps>): ReactElement {
  const t = useTranslations("orders.pattern");
  const base = designId && versionId ? `/designs/${designId}/versions/${versionId}` : null;
  return (
    <Card title={t("title")}>
      {base === null ? (
        <p className="text-sm text-muted">{t("none")}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-base font-semibold text-text">
            {designTitle === undefined || versionNo === undefined
              ? "…"
              : t("version", { design: designTitle, n: versionNo })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href={base}>
              <Button variant="secondary">{t("open")}</Button>
            </Link>
            <Link href={base}>
              <Button variant="secondary">{t("print")}</Button>
            </Link>
            <Link href={`${base}/projector`}>
              <Button variant="secondary">{t("projector")}</Button>
            </Link>
          </div>
        </div>
      )}
    </Card>
  );
}
