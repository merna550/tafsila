/** The "real cost" card: editable cost lines, the computed overhead, the total, the fabric-calculator link and the note on where hourly rate and overhead come from. */
import { PRICE_LINE_KINDS } from "@tafsila/utils";
import { Card, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { Link } from "@/shared/i18n";
import type { DraftLine, DraftPrice, InputKind } from "../model/pricing-draft";
import { COST_COLUMNS, CostLineRow } from "./CostLineRow";

/** Props for {@link CostLinesCard}. */
export interface CostLinesCardProps {
  /** The lines. */
  readonly lines: readonly DraftLine[];
  /** The price the lines make, or null while one is invalid. */
  readonly price: DraftPrice | null;
  /** Overhead as a percent of the other lines (from settings). */
  readonly overheadPercent: number;
  /** The linked design, for the "metres from the fabric calculator" link; null hides it. */
  readonly designId: string | null;
  /** Changes a field of a line. */
  readonly onLine: (id: string, patch: Partial<Pick<DraftLine, "label" | "quantity" | "unit">>) => void;
  /** Adds an empty line. */
  readonly onAdd: (kind: InputKind) => void;
  /** Removes a line. */
  readonly onRemove: (id: string) => void;
  /** The template picker, shown above the lines. */
  readonly picker: ReactElement;
}

/** The kinds a line can be added as (overhead is computed). */
const ADDABLE = PRICE_LINE_KINDS.filter((kind): kind is InputKind => kind !== "overhead");

/**
 * The header row of the table; it shows from the large layout up, where the cells line up in columns.
 *
 * @returns The row.
 */
function ColumnHeads(): ReactElement {
  const t = useTranslations("pricing.cost.columns");
  return (
    <div
      aria-hidden="true"
      className={`hidden border-b border-line px-5 py-3 text-sm text-muted ${COST_COLUMNS}`}
    >
      <span className="lg:col-span-2">{t("kind")}</span>
      <span className="lg:col-span-3">{t("note")}</span>
      <span className="lg:col-span-2">{t("quantity")}</span>
      <span className="lg:col-span-2">{t("unit")}</span>
      <span className="lg:col-span-2">{t("total")}</span>
      <span className="lg:col-span-1" />
    </div>
  );
}

/**
 * The bottom bar: the workshop costs that were added, and the total cost.
 *
 * @param props - The overhead percent and amount, and the total (null while a line is invalid).
 * @param props.overheadPercent - Overhead percent from settings.
 * @param props.overhead - The overhead in piastres, or null.
 * @param props.cost - The total cost in piastres, or null.
 * @returns The bar.
 */
function CostSummary({
  overheadPercent,
  overhead,
  cost,
}: Readonly<{ overheadPercent: number; overhead: number | null; cost: number | null }>): ReactElement {
  const t = useTranslations("pricing");
  const money = useMoney();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-line px-5 py-4">
      <span className="text-sm text-muted">
        {t("cost.overhead", {
          percent: overheadPercent,
          amount: overhead === null ? t("invalidAmount") : money(overhead),
        })}
      </span>
      <span className="flex items-baseline gap-3">
        <span className="text-lg font-bold text-text">{t("cost.total")}</span>
        <span className="text-xl font-bold text-text" data-testid="pricing-cost">
          {cost === null ? t("invalidAmount") : money(cost)}
        </span>
      </span>
    </div>
  );
}

/**
 * Renders the card.
 *
 * @param props - Lines, price and handlers.
 * @returns The card.
 */
export function CostLinesCard(props: Readonly<CostLinesCardProps>): ReactElement {
  const { lines, price, overheadPercent, designId, onLine, onAdd, onRemove, picker } = props;
  const t = useTranslations("pricing");
  const money = useMoney();
  const totals = price?.quote.lines ?? [];
  const overhead = totals.at(-1);
  return (
    <Card className="min-w-0 gap-0! p-0!">
      <h2 className="sr-only">{t("cost.title")}</h2>
      <div className="border-b border-line p-5 empty:hidden">{picker}</div>
      <ColumnHeads />
      <ul className="m-0 list-none p-0">
        {lines.map((line, index) => (
          <CostLineRow
            key={line.id}
            line={line}
            total={price === null ? null : money(totals[index]?.totalPiastres ?? 0)}
            onChange={(patch) => onLine(line.id, patch)}
            onRemove={() => onRemove(line.id)}
          />
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
        <div className="w-56 max-w-full">
          <Select
            aria-label={t("cost.addLine")}
            placeholder={t("cost.addLine")}
            options={ADDABLE.map((kind) => ({ value: kind, label: t(`kinds.${kind}`) }))}
            onValueChange={(kind) => onAdd(kind as InputKind)}
            value=""
          />
        </div>
        <p className="m-0 text-sm text-muted">
          {t("cost.settingsNote")}{" "}
          <Link href="/profile" className="font-semibold text-primary underline">
            {t("cost.settingsLink")}
          </Link>
        </p>
      </div>
      {designId === null ? null : (
        <p className="m-0 border-t border-line px-5 py-3 text-sm">
          <Link href={`/designs/${designId}/pattern`} className="font-semibold text-primary underline">
            {t("cost.fabricLink")}
          </Link>
        </p>
      )}
      <CostSummary
        overheadPercent={overheadPercent}
        overhead={overhead?.totalPiastres ?? null}
        cost={price === null ? null : price.quote.costPiastres}
      />
    </Card>
  );
}
