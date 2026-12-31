"use client";
/** The cards: collected this month (with the change), owed (with the late part), open orders and new clients. */
import type { WorkshopHome } from "@tafsila/schemas";
import { StatTile } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { Link } from "@/shared/i18n";
import { describeChange } from "../model/home-view";

/** Text colour of the change line by direction. */
const CHANGE_TONE: Record<ReturnType<typeof describeChange>["direction"], string> = {
  up: "text-success",
  down: "text-danger",
  same: "",
  none: "",
};

/** Props for {@link HomeStatCards}. */
interface HomeStatCardsProps {
  /** The home numbers. */
  readonly home: WorkshopHome;
}

/**
 * Renders the cards (the two money cards only when the API sent the money parts) as one description list, so a screen reader reads each as "label: value".
 *
 * @param props - The home numbers.
 * @returns The cards.
 */
export function HomeStatCards({ home }: Readonly<HomeStatCardsProps>): ReactElement {
  const t = useTranslations("workshopHome.cards");
  const money = useMoney();
  const { collected, owed } = home;
  const change = describeChange(collected?.changePercent ?? null);
  return (
    <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="home-cards">
      {collected ? (
        <StatTile
          data-testid="card-collected"
          label={t("collected")}
          countUp={collected.thisMonthPiastres}
          format={money}
          hint={
            <span className={CHANGE_TONE[change.direction]}>
              {change.direction === "up" || change.direction === "down" ? (
                <span aria-hidden="true">{change.direction === "up" ? "↑ " : "↓ "}</span>
              ) : null}
              {t(`change.${change.direction}`, { percent: change.percent })}
            </span>
          }
        />
      ) : null}
      {owed ? (
        <StatTile
          data-testid="card-owed"
          label={t("owed")}
          countUp={owed.piastres}
          format={money}
          hint={
            <Link href="/payments" className="font-medium text-primary underline">
              {t("late", { amount: money(owed.latePiastres) })}
              <span aria-hidden="true" className="ms-1 inline-block rtl:-scale-x-100">
                →
              </span>
            </Link>
          }
        />
      ) : null}
      <StatTile
        data-testid="card-open"
        label={t("open")}
        countUp={home.orders.open}
        hint={t("deliveredThisWeek", { count: home.orders.deliveredThisWeek })}
      />
      <StatTile
        data-testid="card-clients"
        label={t("newClients")}
        countUp={home.clients.newThisMonth}
        hint={t("totalClients", { count: home.clients.total })}
      />
    </dl>
  );
}
