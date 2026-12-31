"use client";
/** "Today's appointments": one row per visit with the client and the piece, the time, and a tag for what the visit is for (the stage colour of the order). */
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
 * Renders the card as a plain list, the same on a phone and on a desktop; the client of each row opens the order.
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
        <ul className="m-0 flex list-none flex-col p-0">
          {items.map((item) => (
            <li
              key={item.orderId}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-3 last:border-b-0"
            >
              <span className="flex min-w-0 flex-1 basis-40 flex-col">
                <Link href={`/orders/${item.orderId}`} className="font-semibold">
                  {item.clientName}
                </Link>
                <span className="text-sm text-muted">{item.orderTitle}</span>
              </span>
              <time dateTime={item.at} className="font-semibold">
                {formatCairoTime(new Date(item.at), locale)}
              </time>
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
