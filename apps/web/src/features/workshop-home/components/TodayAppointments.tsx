"use client";
/** "Today's appointments": time, client, the piece and a tag for what the visit is for (the stage colour of the order). */
import type { WorkshopHome } from "@tafsila/schemas";
import { Card } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { STAGE_STYLES } from "@/entities/order";
import { formatCairoTime, type DateLocale } from "@/shared/format";
import { Link } from "@/shared/i18n";

/** Props for {@link TodayAppointments}. */
interface TodayAppointmentsProps {
  /** Today's appointments, soonest first. */
  readonly items: WorkshopHome["appointmentsToday"];
}

/**
 * Renders the card; each row opens the order.
 *
 * @param props - The appointments.
 * @returns The card.
 */
export function TodayAppointments({ items }: Readonly<TodayAppointmentsProps>): ReactElement {
  const t = useTranslations("workshopHome.appointments");
  const locale = useLocale() as DateLocale;
  return (
    <Card data-testid="home-appointments" title={t("title")}>
      {items.length === 0 ? (
        <p className="m-0 text-muted">{t("empty")}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
          {items.map((item) => (
            <li key={item.orderId} className="flex items-center gap-3 py-3">
              <time dateTime={item.at} className="w-14 shrink-0 font-semibold">
                {formatCairoTime(new Date(item.at), locale)}
              </time>
              <Link href={`/orders/${item.orderId}`} className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold">{item.clientName}</span>
                <span className="truncate text-sm text-muted">{item.orderTitle}</span>
              </Link>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STAGE_STYLES[item.stage].pill}`}
              >
                {t(`kinds.${item.kind}`)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
