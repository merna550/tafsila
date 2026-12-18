/** One editable cost line: its kind and note, quantity x unit cost, the total and a remove button. */
import { CloseIcon, IconButton, Input } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { DraftLine } from "../model/pricing-draft";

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
 * Renders the line; its inputs are named by kind so a screen reader can tell them apart.
 *
 * @param props - The line and its handlers.
 * @returns The row.
 */
export function CostLineRow({ line, total, onChange, onRemove }: Readonly<CostLineRowProps>): ReactElement {
  const t = useTranslations("pricing");
  const kind = t(`kinds.${line.kind}`);
  const unit = t(`units.${line.kind}`);
  return (
    <li className="flex flex-col gap-2 border-b border-line py-4 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <span className="font-bold text-text">{kind}</span>
        <span className="text-lg font-bold text-text">{total ?? t("invalidAmount")}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          className="w-24!"
          inputMode="decimal"
          aria-label={t("quantityOf", { kind, unit })}
          value={line.quantity}
          onChange={(event) => onChange({ quantity: event.target.value })}
        />
        <span className="text-sm text-muted">{unit} ×</span>
        <Input
          className="w-28!"
          inputMode="decimal"
          aria-label={t("unitOf", { kind })}
          value={line.unit}
          onChange={(event) => onChange({ unit: event.target.value })}
        />
        <Input
          className="min-w-32! flex-1!"
          aria-label={t("noteOf", { kind })}
          placeholder={t("notePlaceholder")}
          value={line.label}
          onChange={(event) => onChange({ label: event.target.value })}
        />
        <IconButton label={t("removeLine", { kind })} variant="ghost" onClick={onRemove}>
          <CloseIcon />
        </IconButton>
      </div>
    </li>
  );
}
