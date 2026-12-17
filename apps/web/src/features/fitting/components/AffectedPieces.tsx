/** The "what changes in the pattern" card: the pieces whose outline differs, and a line about the version that will be made. */
import type { FitPreview } from "@tafsila/schemas";
import { Card } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { AppLocale } from "@/shared/i18n";

/** Props for {@link AffectedPieces}. */
export interface AffectedPiecesProps {
  /** What applying would do; null without a pattern or corrections. */
  readonly preview: FitPreview | null;
  /** Version number of the pattern the order uses now. */
  readonly currentVersionNo: number | null;
  /** True while the rows are not saved, so the preview is out of date. */
  readonly stale: boolean;
}

/**
 * The chips of the changed pieces, or a line saying none change.
 *
 * @param props - The preview.
 * @param props.preview - What applying would do.
 * @returns The chips or the line.
 */
function PieceChips({ preview }: Readonly<{ preview: FitPreview }>): ReactElement | null {
  const t = useTranslations("fitting.pieces");
  const locale = useLocale() as AppLocale;
  if (preview.status === "invalid") {
    return (
      <p role="alert" className="m-0 rounded-md bg-late-soft px-3 py-2 text-sm text-late-ink">
        {t("invalid")}
      </p>
    );
  }
  if (preview.changedPieces.length === 0) return <p className="m-0 text-sm text-muted">{t("unchanged")}</p>;
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
      {preview.changedPieces.map((piece) => (
        <li
          key={piece.id}
          className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm font-semibold"
        >
          <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
          {piece.name[locale]}
        </li>
      ))}
    </ul>
  );
}

/**
 * Renders the card, or a hint about why there is nothing to show.
 *
 * @param props - The preview and the current version.
 * @returns The card.
 */
export function AffectedPieces({
  preview,
  currentVersionNo,
  stale,
}: Readonly<AffectedPiecesProps>): ReactElement {
  const t = useTranslations("fitting.pieces");
  return (
    <Card title={t("title")}>
      <div className="flex flex-col gap-3" aria-busy={stale}>
        {preview === null ? (
          <p className="m-0 text-sm text-muted">{t("none")}</p>
        ) : (
          <PieceChips preview={preview} />
        )}
        {preview && currentVersionNo !== null ? (
          <p className="m-0 rounded-md bg-surface-hover px-3 py-2 text-sm text-text">
            {t("version", { current: currentVersionNo, next: preview.nextVersionNo })}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
