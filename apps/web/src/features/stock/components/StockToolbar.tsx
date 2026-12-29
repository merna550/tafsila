/** The kind tabs (all, fabrics, linings, accessories), the search box and the density switch above the stock list. */
import { Input, SearchIcon, SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DensitySwitch } from "@/shared/data-table";
import type { StockKindFilter } from "../model/stock-kind";

/** Props for {@link StockToolbar}. */
interface StockToolbarProps {
  /** The chosen kind tab. */
  readonly kind: StockKindFilter;
  /** Called with the chosen tab. */
  readonly onKind: (kind: StockKindFilter) => void;
  /** What was typed in the search. */
  readonly text: string;
  /** Called with every change of the search. */
  readonly onText: (value: string) => void;
  /** Number of items, shown on the "all" tab; null while loading. */
  readonly total: number | null;
}

/**
 * Renders the tabs, the search and the density switch side by side (stacked on a phone).
 *
 * @param props - Tab, search and handlers.
 * @returns The toolbar.
 */
export function StockToolbar({
  kind,
  onKind,
  text,
  onText,
  total,
}: Readonly<StockToolbarProps>): ReactElement {
  const t = useTranslations("stock");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SegmentedControl
        label={t("kinds.label")}
        className="max-w-full overflow-x-auto whitespace-nowrap"
        value={kind}
        onChange={onKind}
        options={[
          { value: "all", label: total === null ? t("kinds.all") : t("kinds.allCount", { count: total }) },
          { value: "fabric", label: t("kinds.fabric") },
          { value: "lining", label: t("kinds.lining") },
          { value: "accessory", label: t("kinds.accessory") },
        ]}
      />
      <div className="relative min-w-60 flex-1">
        <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-5 text-muted" />
        <Input
          type="search"
          aria-label={t("search")}
          placeholder={t("search")}
          value={text}
          onChange={(event) => onText(event.target.value)}
          className="ps-10"
        />
      </div>
      <DensitySwitch />
    </div>
  );
}
