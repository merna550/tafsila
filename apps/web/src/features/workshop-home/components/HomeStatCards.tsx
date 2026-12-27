"use client";
/** The cards: collected this month (with the change), owed (with the late part), open orders and new clients. */
import type { WorkshopHome } from "@tafsila/schemas";
import { StatTile } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { describeChange } from "../model/home-view";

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
          hint={t(`change.${change.direction}`, { percent: change.percent })}
        />
      ) : null}
      {owed ? (
        <StatTile
          data-testid="card-owed"
          label={t("owed")}
          countUp={owed.piastres}
          format={money}
          hint={t("late", { amount: money(owed.latePiastres) })}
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
