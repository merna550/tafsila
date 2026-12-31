/** The editable size grid: one row per measurement (grouped like the measurement form), one column per size, cells in cm. */
import { Input, Table, type TableColumn } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { FIELD_GROUPS, type MeasurementField } from "@/features/measurements/model";
import { cellKey, type GridTexts, type GridVerdict } from "../model/size-grid";

/** Props for {@link SizeGrid}. */
interface SizeGridProps {
  /** Texts of all cells. */
  readonly texts: GridTexts;
  /** Which cells changed or are wrong. */
  readonly verdict: GridVerdict;
  /** Called with every edit. */
  readonly onEdit: (size: string, field: MeasurementField, value: string) => void;
}

/**
 * Picks the look of a cell: wrong beats changed beats normal. A wrong cell also carries `aria-invalid`.
 *
 * @param invalid - True when the cell has a problem.
 * @param dirty - True when the cell changed.
 * @returns Classes for the input.
 */
function cellClasses(invalid: boolean, dirty: boolean): string {
  if (invalid) return "border-2 border-danger";
  return dirty ? "border-accent bg-accent-soft" : "border-transparent bg-background";
}

/**
 * Builds the columns: the measurement label (the row header) and one input column per size.
 *
 * @param props - Texts, verdict and the edit handler.
 * @param labels - Translator of the measurement labels.
 * @param cellLabel - Builds the accessible name of an input from the measurement and the size.
 * @param measurement - Header of the first column.
 * @returns The table columns.
 */
function gridColumns(
  { texts, verdict, onEdit }: Readonly<SizeGridProps>,
  labels: (field: MeasurementField) => string,
  cellLabel: (field: string, size: string) => string,
  measurement: string,
): readonly TableColumn<MeasurementField>[] {
  return [
    { id: "field", header: measurement, rowHeader: true, sticky: true, cell: (field) => labels(field) },
    ...verdict.sizes.map((size): TableColumn<MeasurementField> => ({
      id: size,
      header: <span dir="ltr">{size}</span>,
      align: "center",
      cell: (field) => {
        const key = cellKey(size, field);
        const invalid = verdict.invalid.has(key);
        const dirty = verdict.dirty.has(key);
        return (
          <Input
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            aria-label={cellLabel(labels(field), size)}
            aria-invalid={invalid}
            data-dirty={dirty}
            value={texts[size]?.[field] ?? ""}
            onChange={(event) => onEdit(size, field, event.target.value)}
            className={`w-20 px-2 text-center ${cellClasses(invalid, dirty)}`}
          />
        );
      },
    })),
  ];
}

/**
 * Renders the table. Cells are inputs labelled "measurement size", so each is findable by a screen reader.
 * A grid of sizes has no useful card form, so it scrolls sideways on a phone with the measurement column in view.
 *
 * @param props - Texts, verdict and the edit handler.
 * @returns The grid.
 */
export function SizeGrid(props: Readonly<SizeGridProps>): ReactElement {
  const t = useTranslations("admin.sizes");
  const groups = useTranslations("measurements.groups");
  const labels = useTranslations("measurements");
  const columns = gridColumns(
    props,
    (field) => labels(`labels.${field}`),
    (field, size) => t("cellLabel", { field, size }),
    t("measurement"),
  );
  return (
    <Table
      caption={t("caption")}
      columns={columns}
      groups={FIELD_GROUPS.map((group) => ({ id: group.id, header: groups(group.id), rows: group.fields }))}
      getRowKey={(field) => field}
    />
  );
}
