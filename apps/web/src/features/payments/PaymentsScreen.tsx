"use client";
/** The /payments screen: heading with the period switch and the record button, the four cards, and the tabs for the movements and for what each client owes. */
import { Button, EmptyState, PageHeader, Tabs } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type ReactElement } from "react";
import { DataState } from "@/shared/data-state";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { MovementsTable } from "./components/MovementsTable";
import { OutstandingTable } from "./components/OutstandingTable";
import { PaymentCards } from "./components/PaymentCards";
import { PaymentSearch } from "./components/PaymentSearch";
import { PeriodSwitch } from "./components/PeriodSwitch";
import { RecordPaymentFromPage } from "./components/RecordPaymentFromPage";
import { useOutstanding, usePaymentList, usePaymentSummary } from "./hooks/use-payments";
import { periodRange, type DayRange, type Period } from "./model/period";

/** Rows the movements ask for first, and added by each "show more". */
const PAGE_SIZE = 20;

/** The tabs of the screen. */
type PaymentsTab = "movements" | "outstanding";

/** Props for {@link MovementsPanel}. */
interface MovementsPanelProps {
  /** The period's days. */
  readonly range: DayRange;
  /** What was typed in the search. */
  readonly text: string;
}

/**
 * The movements table with its loading, empty and error states and a "show more" button.
 *
 * @param props - The period and the search text.
 * @returns The panel.
 */
function MovementsPanel({ range, text }: Readonly<MovementsPanelProps>): ReactElement {
  const t = useTranslations("payments");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const q = useDebouncedValue(text.trim());
  const list = usePaymentList(range, q, limit);
  const items = list.data?.items ?? [];
  const searching = q !== "";
  return (
    <DataState
      isPending={list.isPending}
      error={list.error}
      isEmpty={items.length === 0 && !searching}
      onRetry={() => void list.refetch()}
      emptyTitle={t("empty.title")}
      emptyDescription={t("empty.description")}
    >
      {items.length === 0 ? (
        <EmptyState title={t("noResults.title")} description={t("noResults.description")} />
      ) : (
        <div className="flex flex-col gap-3">
          <MovementsTable items={items} />
          {(list.data?.total ?? 0) > items.length ? (
            <Button variant="secondary" className="self-center" onClick={() => setLimit(limit + PAGE_SIZE)}>
              {t("more")}
            </Button>
          ) : null}
        </div>
      )}
    </DataState>
  );
}

/**
 * The balances per client, filtered by the search text.
 *
 * @param props - The search text.
 * @param props.text - What was typed in the search.
 * @returns The panel.
 */
function OutstandingPanel({ text }: Readonly<{ text: string }>): ReactElement {
  const t = useTranslations("payments");
  const outstanding = useOutstanding();
  const needle = text.trim().toLowerCase();
  const items = useMemo(
    () => (outstanding.data?.items ?? []).filter((row) => row.client.name.toLowerCase().includes(needle)),
    [outstanding.data, needle],
  );
  return (
    <DataState
      isPending={outstanding.isPending}
      error={outstanding.error}
      isEmpty={(outstanding.data?.items.length ?? 0) === 0}
      onRetry={() => void outstanding.refetch()}
      emptyTitle={t("outstanding.empty.title")}
      emptyDescription={t("outstanding.empty.description")}
    >
      {items.length === 0 ? (
        <EmptyState title={t("noResults.title")} description={t("noResults.description")} />
      ) : (
        <OutstandingTable items={items} />
      )}
    </DataState>
  );
}

/**
 * Composes the screen.
 *
 * @returns The screen.
 */
export function PaymentsScreen(): ReactElement {
  const t = useTranslations("payments");
  const dir = DIRECTION[useLocale() as AppLocale];
  const [period, setPeriod] = useState<Period>("month");
  const [tab, setTab] = useState<PaymentsTab>("movements");
  const [text, setText] = useState("");
  const range = useMemo(() => periodRange(period, new Date()), [period]);
  const summary = usePaymentSummary(range);
  const search = <PaymentSearch value={text} onChange={setText} />;
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageHeader
        title={t("title")}
        actions={
          <>
            <PeriodSwitch value={period} onChange={setPeriod} />
            <RecordPaymentFromPage />
          </>
        }
      />
      <PaymentCards summary={summary.data} onShowOutstanding={() => setTab("outstanding")} />
      <Tabs
        label={t("tabs.label")}
        dir={dir}
        value={tab}
        onValueChange={(next) => setTab(next as PaymentsTab)}
        items={[
          {
            value: "movements",
            label: t("tabs.movements"),
            content: (
              <div className="flex flex-col gap-4 pt-4">
                {search}
                <MovementsPanel range={range} text={text} />
              </div>
            ),
          },
          {
            value: "outstanding",
            label: t("tabs.outstanding"),
            content: (
              <div className="flex flex-col gap-4 pt-4">
                {search}
                <OutstandingPanel text={text} />
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
