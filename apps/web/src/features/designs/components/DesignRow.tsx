/** One design card: garment drawing, title and type, client, last change, version count and state; the card opens the design and a button asks to delete it. */
import { Badge } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { DesignRow as DesignRowView } from "@/entities/design";
import { OptionIllustration } from "@/features/design-picker";
import { Link } from "@/shared/i18n";
import { DesignStatusBadge } from "./DesignStatusBadge";

/** Props for {@link DesignRow}. */
interface DesignRowProps {
  /** The design to show. */
  readonly row: DesignRowView;
  /** Asks to delete this design. */
  readonly onDelete: (row: DesignRowView) => void;
}

/**
 * Renders a design as a card.
 *
 * @param props - The row and the delete handler.
 * @returns A list item.
 */
export function DesignRow({ row, onDelete }: Readonly<DesignRowProps>): ReactElement {
  const t = useTranslations("designs.row");
  const picker = useTranslations("designPicker.category");
  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-transparent shadow-card bg-surface">
      <Link
        href={`/designs/${row.id}`}
        className="flex flex-col hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
      >
        <span className="relative flex h-36 items-center justify-center bg-background p-4 text-primary">
          <OptionIllustration path="category" value={row.category} />
          <Badge tone="neutral" className="absolute end-3 top-3">
            {t("versions", { count: row.versionCount })}
          </Badge>
        </span>
        <span className="flex flex-col gap-1 border-t border-line p-4">
          <strong className="min-w-0 break-words text-lg font-semibold text-text">{row.title}</strong>
          <span className="text-base text-muted">
            {picker(row.category)}
            {row.clientName === null ? null : ` · ${t("client", { name: row.clientName })}`}
          </span>
          <span className="flex items-center justify-between gap-2 pt-1 text-base text-muted">
            <span>{t("updated", { when: row.updated })}</span>
            <DesignStatusBadge status={row.status} />
          </span>
        </span>
      </Link>
      <div className="flex border-t border-line px-2">
        <button
          type="button"
          onClick={() => onDelete(row)}
          className="min-h-11 rounded-md px-3 text-sm font-semibold text-danger hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
        >
          {t("delete")}
          <span className="sr-only"> {row.title}</span>
        </button>
      </div>
    </li>
  );
}
