"use client";
/** "Today's appointments": time, client, the piece and a tag for what the visit is for (the stage colour of the order). */
import type { WorkshopHome } from "@tafsila/schemas";
import { Card, Table, type TableColumn } from "@tafsila/ui";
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

/** One appointment of the list. */
type Appointment = WorkshopHome["appointmentsToday"][number];

/**
 * Builds the columns: time, client (link to the order), the piece and the kind of visit in the stage colour.
 *
 * @returns The columns.
 */
function useColumns(): TableColumn<Appointment>[] {
  const t = useTranslations("workshopHome.appointments");
  const locale = useLocale() as DateLocale;
  return [
    {
      id: "time",
      header: t("columns.time"),
      cell: (item) => (
        <time dateTime={item.at} className="font-semibold">
          {formatCairoTime(new Date(item.at), locale)}
        </time>
      ),
    },
    {
      id: "client",
      header: t("columns.client"),
      rowHeader: true,
      card: "title",
      cell: (item) => (
        <Link href={`/orders/${item.orderId}`} className="font-semibold">
          {item.clientName}
        </Link>
      ),
    },
    { id: "piece", header: t("columns.piece"), cell: (item) => item.orderTitle },
    {
      id: "kind",
      header: t("columns.kind"),
      card: "badge",
      cell: (item) => (
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STAGE_STYLES[item.stage].pill}`}>
          {t(`kinds.${item.kind}`)}
        </span>
      ),
    },
  ];
}

/**
 * Renders the card; the client of each row opens the order.
 *
 * @param props - The appointments.
 * @returns The card.
 */
export function TodayAppointments({ items }: Readonly<TodayAppointmentsProps>): ReactElement {
  const t = useTranslations("workshopHome.appointments");
  const columns = useColumns();
  return (
    <Card data-testid="home-appointments" title={t("title")}>
      {items.length === 0 ? (
        <p className="m-0 text-muted">{t("empty")}</p>
      ) : (
        <Table
          columns={columns}
          rows={items}
          getRowKey={(item) => item.orderId}
          caption={t("caption")}
          look="plain"
          narrow="cards"
        />
      )}
    </Card>
  );
}
