/** The "real cost" card: editable cost lines, the computed overhead, the total, the fabric-calculator link and the note on where hourly rate and overhead come from. */
import { PRICE_LINE_KINDS } from "@tafsila/utils";
import { Card, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { Link } from "@/shared/i18n";
import type { DraftLine, DraftPrice, InputKind } from "../model/pricing-draft";
import { CostLineRow } from "./CostLineRow";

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
 * The computed overhead line.
 *
 * @param props - The percent and the total.
 * @param props.percent - Overhead percent from settings.
 * @param props.totalPiastres - Its total, or null while a line is invalid.
 * @returns The row.
 */
function OverheadRow({
  percent,
  totalPiastres,
}: Readonly<{ percent: number; totalPiastres: number | null }>): ReactElement {
  const t = useTranslations("pricing");
  const money = useMoney();
  return (
    <li className="flex items-center justify-between gap-3 border-b border-line py-4">
      <span>
        <span className="block font-bold text-text">{t("kinds.overhead")}</span>
        <span className="text-sm text-muted">{t("cost.overheadOf", { percent })}</span>
      </span>
      <span className="text-lg font-bold text-text">
        {totalPiastres === null ? t("invalidAmount") : money(totalPiastres)}
      </span>
    </li>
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
    <Card className="min-w-0 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-xl font-bold text-text">{t("cost.title")}</h2>
        {designId === null ? null : (
          <Link
            href={`/designs/${designId}/pattern`}
            className="text-sm font-semibold text-primary underline"
          >
            {t("cost.fabricLink")}
          </Link>
        )}
      </div>
      {picker}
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
        <OverheadRow percent={overheadPercent} totalPiastres={overhead?.totalPiastres ?? null} />
      </ul>
      <div className="flex items-center justify-between gap-3 border-t-2 border-text pt-4">
        <span className="text-lg font-bold text-text">{t("cost.total")}</span>
        <span className="text-xl font-bold text-text" data-testid="pricing-cost">
          {price === null ? t("invalidAmount") : money(price.quote.costPiastres)}
        </span>
      </div>
      <Select
        aria-label={t("cost.addLine")}
        placeholder={t("cost.addLine")}
        options={ADDABLE.map((kind) => ({ value: kind, label: t(`kinds.${kind}`) }))}
        onValueChange={(kind) => onAdd(kind as InputKind)}
        value=""
      />
      <p className="m-0 text-sm text-muted">
        {t("cost.settingsNote")}{" "}
        <Link href="/profile" className="font-semibold text-primary underline">
          {t("cost.settingsLink")}
        </Link>
      </p>
    </Card>
  );
}
