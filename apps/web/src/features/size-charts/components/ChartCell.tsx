/** One cell of the chart table: an input for her own charts, plain text for the standard chart. */
import type { ReactElement } from "react";
import { cellTone } from "../model/chart-grid";

/** Props for {@link ChartCell}. */
interface ChartCellProps {
  /** Text shown (centimetres). */
  readonly value: string;
  /** Accessible name, e.g. "Bust, size M". */
  readonly label: string;
  /** True for the standard chart. */
  readonly readOnly: boolean;
  /** True for a cell edited by hand. */
  readonly edited: boolean;
  /** Title of an edited cell. */
  readonly editedLabel: string;
  /** True when the cell has a problem. */
  readonly invalid: boolean;
  /** Called with the typed text. */
  readonly onChange: (text: string) => void;
  /** Called with the text when the box loses focus. */
  readonly onBlur: (text: string) => void;
}

/**
 * Renders one cell.
 *
 * @param props - Value, state and handlers.
 * @returns The cell content.
 */
export function ChartCell(props: Readonly<ChartCellProps>): ReactElement {
  const { value, label, readOnly, edited, editedLabel, invalid, onChange, onBlur } = props;
  if (readOnly) return <span className="px-2">{value}</span>;
  return (
    <input
      inputMode="decimal"
      autoComplete="off"
      aria-label={label}
      aria-invalid={invalid}
      title={edited ? editedLabel : undefined}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={(e) => onBlur(e.target.value)}
      className={`h-11 w-20 rounded-md border bg-surface px-2 text-center text-base focus-visible:outline-2 focus-visible:outline-focus ${cellTone({ invalid, edited })}`}
    />
  );
}
