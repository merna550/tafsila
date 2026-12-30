"use client";
/** One imported file in the list: its name, pieces, last change, and what can be done with it. */
import type { PatternDocumentListItem } from "@tafsila/schemas";
import { Button, ButtonLink } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { formatRelativeTime } from "@/shared/format";
import { Link, type AppLocale } from "@/shared/i18n";

/** Props of {@link DrawingRow}. */
interface DrawingRowProps {
  /** The drawing. */
  readonly drawing: PatternDocumentListItem;
  /** Asks whether to delete it. */
  readonly onDelete: () => void;
}

/**
 * Renders the row.
 *
 * @param props - The drawing and the handler.
 * @returns The list item.
 */
export function DrawingRow({ drawing, onDelete }: Readonly<DrawingRowProps>): ReactElement {
  const t = useTranslations("patternImport.list");
  const locale = useLocale() as AppLocale;
  const { id, title, pieceCount, updatedAt } = drawing;
  return (
    <li
      className="flex flex-wrap items-center gap-3 border-b border-line py-3 last:border-b-0"
      data-testid="imported-drawing"
    >
      <svg viewBox="0 0 84 84" aria-hidden="true" className="size-11 shrink-0 rounded-md bg-background">
        <path
          d="M20 62V26l24-8 20 22-4 22z"
          strokeWidth="3"
          strokeLinejoin="round"
          className="fill-none stroke-draw-cut"
        />
      </svg>
      <div className="flex min-w-0 flex-1 flex-col">
        <strong className="break-words text-base font-semibold text-text">
          <bdi>{title}</bdi>
        </strong>
        <span className="text-sm text-muted">
          {t("pieces", { count: pieceCount })} · {formatRelativeTime(new Date(updatedAt), new Date(), locale)}
        </span>
      </div>
      <div className="flex gap-2">
        <ButtonLink asChild variant="secondary">
          <Link href={`/drawings/${id}/edit`} aria-label={t("openNamed", { title })}>
            {t("open")}
          </Link>
        </ButtonLink>
        <Button variant="text" onClick={onDelete} aria-label={t("deleteNamed", { title })}>
          {t("delete")}
        </Button>
      </div>
    </li>
  );
}
