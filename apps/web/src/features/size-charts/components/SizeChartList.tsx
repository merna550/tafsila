/** The list of charts on the side: her own charts, then the standard chart (dashed, read only). */
import type { WorkshopSizeChartItem } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link SizeChartList}. */
interface SizeChartListProps {
  /** Every chart, the standard one included. */
  readonly items: readonly WorkshopSizeChartItem[];
  /** The chart shown now. */
  readonly selectedId: string;
  /** Called with the id of the chosen chart. */
  readonly onSelect: (id: string) => void;
}

/**
 * Border classes of a card: dashed for the standard chart, accent for the chosen one.
 *
 * @param item - The chart.
 * @param selected - Whether it is the chosen one.
 * @returns Tailwind classes.
 */
function borderOf(item: WorkshopSizeChartItem, selected: boolean): string {
  if (item.isSystem) return "border-dashed border-line";
  return selected ? "border-primary" : "border-line";
}

/**
 * Renders the charts as cards; the chosen one has `aria-pressed` and an accent border.
 *
 * @param props - Items, the chosen id and handlers.
 * @returns The list.
 */
export function SizeChartList({ items, selectedId, onSelect }: Readonly<SizeChartListProps>): ReactElement {
  const t = useTranslations("sizeCharts");
  const own = items.filter((item) => !item.isSystem);
  const system = items.filter((item) => item.isSystem);
  return (
    <nav aria-label={t("listLabel")} className="flex flex-col gap-3">
      {[...own, ...system].map((item) => {
        const selected = item.id === selectedId;
        const border = borderOf(item, selected);
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(item.id)}
            className={`flex min-h-11 flex-col gap-1 rounded-lg border-2 p-4 text-start focus-visible:outline-2 focus-visible:outline-focus ${border} ${
              item.isSystem ? "bg-background" : "bg-surface"
            }`}
          >
            <strong className="text-base">{item.isSystem ? t("standard.title") : item.name}</strong>
            <span className="text-sm text-muted">
              {item.isSystem ? t("standard.hint") : t("meta", { count: item.sizeCount })}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
