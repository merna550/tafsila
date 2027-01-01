"use client";
/** The /payments screen: heading with the period switch and the record button, the four cards, and the tabs for the movements and for what each client owes. */
import { EmptyState, PageHeader, TablePagination, Tabs } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type ReactElement, type ReactNode } from "react";
import { DataState } from "@/shared/data-state";
import { DensitySwitch, TableEmptyCard, usePaginationLabels } from "@/shared/data-table";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { MovementsTable } from "./components/MovementsTable";
import { OutstandingTable } from "./components/OutstandingTable";
import { PaymentCards } from "./components/PaymentCards";
import { PaymentSearch } from "./components/PaymentSearch";
import { PeriodSwitch } from "./components/PeriodSwitch";
import { RecordPaymentFromPage } from "./components/RecordPaymentFromPage";
import { useOutstanding, usePaymentList, usePaymentSummary } from "./hooks/use-payments";
import { MOVEMENTS_PAGE_SIZE } from "./model/page-size";
import { periodRange, type DayRange, type Period } from "./model/period";

/** The tabs of the screen. */
type PaymentsTab = "movements" | "outstanding";

/** Props for {@link MovementsPanel}. */
interface MovementsPanelProps {
  /** Search and density, inside the table card. */
  readonly toolbar?: ReactNode;
  /** The period's days. */
  readonly range: DayRange;
  /** What was typed in the search. */
  readonly text: string;
}

/**
 * The movements table with its loading, empty and error states and a numbered pager.
 *
 * @param props - The period and the search text.
 * @returns The panel.
 */
function MovementsPanel({ toolbar, range, text }: Readonly<MovementsPanelProps>): ReactElement {
  const t = useTranslations("payments");
  const labels = usePaginationLabels();
  const q = useDebouncedValue(text.trim());
  const list = usePaymentList(range, q);
  const items = list.items;
  const searching = q !== "";
  return (
    <DataState
      isPending={list.isPending}
      error={list.error}
      isEmpty={items.length === 0 && !searching}
      onRetry={list.refetch}
      emptyTitle={t("empty.title")}
      emptyDescription={t("empty.description")}
    >
      {items.length === 0 ? (
        <TableEmptyCard toolbar={toolbar}>
          <EmptyState title={t("noResults.title")} description={t("noResults.description")} />
        </TableEmptyCard>
      ) : (
        <MovementsTable
          items={items}
          toolbar={toolbar}
          footer={
            <TablePagination
              page={list.page}
              pageSize={MOVEMENTS_PAGE_SIZE}
              total={list.total}
              onPageChange={list.setPage}
              labels={labels}
            />
          }
        />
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
function OutstandingPanel({ toolbar, text }: Readonly<{ toolbar: ReactNode; text: string }>): ReactElement {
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
        <TableEmptyCard toolbar={toolbar}>
          <EmptyState title={t("noResults.title")} description={t("noResults.description")} />
        </TableEmptyCard>
      ) : (
        <OutstandingTable items={items} toolbar={toolbar} />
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
  const search = (
    <div className="flex flex-wrap items-center gap-3">
      <PaymentSearch value={text} onChange={setText} />
      <DensitySwitch />
    </div>
  );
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
              <div className="pt-4">
                <MovementsPanel toolbar={search} range={range} text={text} />
              </div>
            ),
          },
          {
            value: "outstanding",
            label: t("tabs.outstanding"),
            content: (
              <div className="pt-4">
                <OutstandingPanel toolbar={search} text={text} />
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
