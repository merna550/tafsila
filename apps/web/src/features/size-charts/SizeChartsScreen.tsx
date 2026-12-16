"use client";
/** The /size-charts screen: her charts and the standard one on the side, the chosen chart as an editable table, and the new-chart dialog. */
import type { WorkshopSizeChartItem } from "@tafsila/schemas";
import { Button, PageHeader, PlusIcon } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { DataState } from "@/shared/data-state";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { NewChartDialogContainer } from "./NewChartDialogContainer";
import type { SourceKind } from "./model/chart-types";
import { SizeChartList } from "./components/SizeChartList";
import { SizeChartView } from "./SizeChartView";
import { useSizeChartActions } from "./hooks/use-size-chart-actions";
import { useSizeChart, useSizeCharts } from "./hooks/use-size-charts";

/**
 * Keeps the chosen chart; falls back to her first chart (or the standard one) when none is chosen or it was deleted.
 *
 * @param items - Every chart.
 * @returns The chosen id and its setter.
 */
function useSelectedChart(items: readonly WorkshopSizeChartItem[]): {
  selectedId: string;
  setPicked: (id: string) => void;
} {
  const [picked, setPicked] = useState("");
  const fallback = items.find((item) => !item.isSystem) ?? items[0];
  return { selectedId: items.some((item) => item.id === picked) ? picked : (fallback?.id ?? ""), setPicked };
}

/**
 * The page title with the "new chart" button.
 *
 * @param props - Handler.
 * @param props.onNew - Called when the button is pressed.
 * @returns The header.
 */
function ChartsHeader({ onNew }: Readonly<{ onNew: () => void }>): ReactElement {
  const t = useTranslations("sizeCharts");
  return (
    <PageHeader
      title={t("title")}
      description={t("subtitle")}
      actions={
        <Button onClick={onNew}>
          <PlusIcon className="size-5" />
          {t("new")}
        </Button>
      }
    />
  );
}

/**
 * Loads the charts and composes the screen.
 *
 * @returns The screen.
 */
export function SizeChartsScreen(): ReactElement {
  const dir = DIRECTION[useLocale() as AppLocale];
  const list = useSizeCharts();
  const [creating, setCreating] = useState<SourceKind | null>(null);
  const items = list.data ?? [];
  const { selectedId, setPicked } = useSelectedChart(items);
  const chart = useSizeChart(selectedId);
  const actions = useSizeChartActions(chart.data);
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <ChartsHeader onNew={() => setCreating("standard")} />
      <DataState
        isPending={list.isPending}
        error={list.error}
        isEmpty={false}
        onRetry={() => void list.refetch()}
      >
        <div className="grid gap-6 lg:grid-cols-5">
          <SizeChartList items={items} selectedId={selectedId} onSelect={setPicked} />
          <div className="min-w-0 lg:col-span-4">
            <DataState
              isPending={chart.isPending}
              error={chart.error}
              isEmpty={false}
              onRetry={() => void chart.refetch()}
            >
              {chart.data ? (
                <SizeChartView
                  chart={chart.data}
                  actions={actions}
                  dir={dir}
                  onCopy={() => setCreating("standard")}
                  onDeleted={() => setPicked("")}
                />
              ) : null}
            </DataState>
          </div>
        </div>
      </DataState>
      {creating !== null && (
        <NewChartDialogContainer
          items={items}
          initialSource={creating}
          pending={actions.pending}
          dir={dir}
          onClose={() => setCreating(null)}
          onCreate={(input) =>
            void actions.create(input).then((result) => {
              if (!result) return;
              setCreating(null);
              setPicked(result.chart.id);
            })
          }
        />
      )}
    </div>
  );
}
