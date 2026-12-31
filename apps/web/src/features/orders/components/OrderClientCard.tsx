/** The client card of an order page: name, phone and the measurements the order uses. */
import { Card } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { formatCairoDate, type DateLocale } from "@/shared/format";
import { Link } from "@/shared/i18n";

/** Props for {@link OrderClientCard}. */
interface OrderClientCardProps {
  /** Client id. */
  readonly clientId: string;
  /** Client name. */
  readonly name: string;
  /** Client phone, or null/undefined when unknown or still loading. */
  readonly phone: string | null | undefined;
  /** The measurement set the order uses: its id and creation moment; null when none. */
  readonly measurements: { readonly id: string; readonly createdAt: string } | null;
}

/**
 * Renders the client of the order.
 *
 * @param props - The client and the measurement set.
 * @returns The card.
 */
export function OrderClientCard({
  clientId,
  name,
  phone,
  measurements,
}: Readonly<OrderClientCardProps>): ReactElement {
  const t = useTranslations("orders.clientCard");
  const locale = useLocale() as DateLocale;
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary"
          >
            {name.slice(0, 1)}
          </span>
          <div className="flex flex-col">
            <span className="font-semibold text-text">{name}</span>
            <span dir="ltr" className="text-start text-sm text-muted">
              {phone ?? t("noPhone")}
            </span>
          </div>
        </div>
        <Link href={`/clients/${clientId}`} className="text-sm font-semibold text-primary">
          {t("profile")}
        </Link>
      </div>
      {measurements ? (
        <Link
          href={`/clients/${clientId}/measurements/${measurements.id}`}
          className="text-sm font-semibold text-primary underline"
        >
          {t("measurementsOn", { date: formatCairoDate(new Date(measurements.createdAt), locale) })}
        </Link>
      ) : null}
    </Card>
  );
}
