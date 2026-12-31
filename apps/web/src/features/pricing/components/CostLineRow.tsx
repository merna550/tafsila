/** One editable cost line as a table row: the kind, a note, quantity, unit cost, the total and a remove button. */
import { IconButton, Input } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { DraftLine } from "../model/pricing-draft";
import { TrashIcon } from "./TrashIcon";

/** The columns of the cost table, shared by its header and its rows: kind, note, quantity, unit cost, total, remove. */
export const COST_COLUMNS = "lg:grid lg:grid-cols-12 lg:items-center lg:gap-3";

/** Props for {@link CostLineRow}. */
export interface CostLineRowProps {
  /** The line. */
  readonly line: DraftLine;
  /** Its total as text, or null while the quantity or unit cost is not a valid amount. */
  readonly total: string | null;
  /** Changes a field. */
  readonly onChange: (patch: Partial<Pick<DraftLine, "label" | "quantity" | "unit">>) => void;
  /** Removes the line. */
  readonly onRemove: () => void;
}

/**
 * Renders the line; its inputs are named by kind so a screen reader can tell them apart. On a phone the cells stack under the kind.
 *
 * @param props - The line and its handlers.
 * @returns The row.
 */
export function CostLineRow({ line, total, onChange, onRemove }: Readonly<CostLineRowProps>): ReactElement {
  const t = useTranslations("pricing");
  const kind = t(`kinds.${line.kind}`);
  const unit = t(`units.${line.kind}`);
  return (
    <li
      className={`flex flex-wrap items-center gap-2 border-b border-line px-5 py-3 last:border-b-0 ${COST_COLUMNS}`}
    >
      <span className="order-1 min-w-0 flex-1 font-bold text-text lg:order-none lg:col-span-2 lg:flex-none">
        {kind}
      </span>
      <Input
        className="order-4 min-w-0 flex-1 lg:order-none lg:col-span-3"
        aria-label={t("noteOf", { kind })}
        placeholder={t("notePlaceholder")}
        value={line.label}
        onChange={(event) => onChange({ label: event.target.value })}
      />
      <span className="order-5 flex min-w-0 items-center gap-1 lg:order-none lg:col-span-2">
        <Input
          className="w-24! min-w-0 lg:w-full!"
          inputMode="decimal"
          aria-label={t("quantityOf", { kind, unit })}
          value={line.quantity}
          onChange={(event) => onChange({ quantity: event.target.value })}
        />
        <span className="text-sm text-muted lg:hidden">{unit} ×</span>
      </span>
      <Input
        className="order-6 w-28! min-w-0 lg:order-none lg:col-span-2 lg:w-full!"
        inputMode="decimal"
        aria-label={t("unitOf", { kind })}
        value={line.unit}
        onChange={(event) => onChange({ unit: event.target.value })}
      />
      <span className="order-2 whitespace-nowrap text-start lg:col-span-2 font-bold text-text lg:order-none">
        {total ?? t("invalidAmount")}
      </span>
      <IconButton
        label={t("removeLine", { kind })}
        variant="text"
        className="order-3 lg:order-none lg:col-span-1"
        onClick={onRemove}
      >
        <TrashIcon />
      </IconButton>
    </li>
  );
}
