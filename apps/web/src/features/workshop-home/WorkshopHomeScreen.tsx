"use client";
/** The workshop home (`/home`, board `Home`): the morning screen with money, orders by stage, today's visits and late payments. */
import { Reveal } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { Suspense, type ReactElement } from "react";
import { WelcomeTracker } from "@/features/auth";
import { NewOrderAction } from "@/features/orders";
import { PhoneNotVerifiedBanner } from "@/features/verify-phone";
import { DataState } from "@/shared/data-state";
import { HomeHeader } from "./components/HomeHeader";
import { HomeStatCards } from "./components/HomeStatCards";
import { LateRows } from "./components/LateRows";
import { MonthlyCollectedChart } from "./components/MonthlyCollectedChart";
import { OrderStageBar } from "./components/OrderStageBar";
import { TodayAppointments } from "./components/TodayAppointments";
import { useWorkshopHome } from "./hooks/use-workshop-home";

/**
 * Loads the numbers and composes the screen. A workshop with no order and no client sees the cards at zero and a first-order hint.
 *
 * @returns The screen.
 */
export function WorkshopHomeScreen(): ReactElement {
  const t = useTranslations("workshopHome");
  const home = useWorkshopHome();
  const data = home.data;
  const firstVisit = data !== undefined && data.clients.total === 0 && data.orders.open === 0;
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PhoneNotVerifiedBanner />
      <Suspense>
        <WelcomeTracker />
      </Suspense>
      <Reveal>
        <HomeHeader now={new Date()} />
      </Reveal>
      <DataState
        isPending={home.isPending}
        error={home.error}
        isEmpty={false}
        skeleton="cards"
        onRetry={() => void home.refetch()}
      >
        {data ? (
          <>
            {firstVisit ? (
              <p
                className="m-0 flex flex-wrap items-center gap-3 rounded-lg bg-primary-soft p-4 text-text"
                data-testid="home-first-visit"
              >
                {t("firstVisit")}
                <NewOrderAction />
              </p>
            ) : null}
            <Reveal index={1}>
              <HomeStatCards home={data} />
            </Reveal>
            <Reveal index={2}>
              <OrderStageBar byStage={data.orders.byStage} />
            </Reveal>
            <Reveal index={3} className="grid gap-6 lg:grid-cols-2">
              {data.monthly ? <MonthlyCollectedChart monthly={data.monthly} /> : null}
              <TodayAppointments items={data.appointmentsToday} />
            </Reveal>
            {data.lateTop ? (
              <Reveal index={4}>
                <LateRows rows={data.lateTop} />
              </Reveal>
            ) : null}
          </>
        ) : null}
      </DataState>
    </div>
  );
}
