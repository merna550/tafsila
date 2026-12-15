/** The rows of the import dialog: a checkbox, name and number; rows that cannot be added are greyed with the reason. */
import { Checkbox } from "@tafsila/ui";
import { formatEgyptianMobile } from "@tafsila/utils";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { ImportLine } from "../model/client-import";

/** Props for {@link ImportRowList}. */
interface ImportRowListProps {
  /** Lines to show (already filtered by the search). */
  readonly lines: readonly ImportLine[];
  /** Positions of the selected lines. */
  readonly selected: ReadonlySet<number>;
  /** Changes a line's selection. */
  readonly onToggle: (index: number, on: boolean) => void;
}

/**
 * Renders the list.
 *
 * @param props - Lines, selection and the toggle handler.
 * @returns The list.
 */
export function ImportRowList({ lines, selected, onToggle }: Readonly<ImportRowListProps>): ReactElement {
  const t = useTranslations("clients.import.status");
  return (
    <ul className="m-0 flex max-h-72 list-none flex-col overflow-y-auto p-0">
      {lines.map((line) => {
        const enabled = line.status === "new";
        const id = `import-row-${line.index}`;
        const shown = line.phone ? formatEgyptianMobile(line.phone) : line.row.phone;
        return (
          <li
            key={line.index}
            className={`flex min-h-11 items-center gap-3 border-b border-border py-2 ${enabled ? "" : "opacity-60"}`}
          >
            <Checkbox
              id={id}
              checked={selected.has(line.index)}
              disabled={!enabled}
              onCheckedChange={(on) => onToggle(line.index, on === true)}
            />
            <label htmlFor={id} className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-semibold">{line.row.name}</span>
              <span dir="ltr" className="text-sm text-muted">
                {shown}
              </span>
            </label>
            {enabled ? null : <span className="shrink-0 text-sm text-muted">{t(line.status)}</span>}
          </li>
        );
      })}
    </ul>
  );
}
