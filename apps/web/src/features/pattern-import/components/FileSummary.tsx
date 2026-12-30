"use client";
/** What was found in the file: its picture, its size, the number of pieces and what is left out. */
import type { LeftOut } from "@tafsila/pattern-document";
import { Badge } from "@tafsila/ui";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { ReadFile } from "../hooks/use-import-pattern";
import { PieceImage } from "./PieceImage";

/** Bytes in a kilobyte. */
const BYTES_PER_KB = 1000;
/** What is not imported, in the order it is said. Style sheets have a warning of their own. */
const LEFT_OUT = [
  "lines",
  "texts",
  "images",
  "copies",
  "unreadable",
] as const satisfies readonly (keyof LeftOut)[];

/** Props of {@link FileSummary}. */
interface FileSummaryProps {
  /** The file. */
  readonly file: ReadFile;
}

/**
 * Renders the summary.
 *
 * @param props - The file.
 * @returns The box.
 */
export function FileSummary({ file }: Readonly<FileSummaryProps>): ReactElement {
  const t = useTranslations("patternImport");
  const format = useFormatter();
  const { drawing } = file;
  const { leftOut, pieces, isSizeKnown } = drawing;
  const missing = LEFT_OUT.filter((key) => leftOut[key] > 0).map((key) =>
    t(`leftOut.${key}`, { count: leftOut[key] }),
  );
  return (
    <div className="flex items-center gap-3 rounded-lg bg-background p-3" data-testid="import-summary">
      <PieceImage pieces={pieces} className="size-20" />
      <div className="flex min-w-0 flex-col gap-1">
        <strong className="break-words font-semibold">
          <bdi>{file.name}</bdi>
        </strong>
        <span className="text-sm text-muted">
          {t("file.size", { kb: Math.ceil(file.bytes / BYTES_PER_KB) })} ·{" "}
          {isSizeKnown && file.unit ? t(`units.${file.unit}`) : t("file.noUnit")}
        </span>
        <span className="flex flex-wrap gap-2">
          <Badge tone="success">{t("file.pieces", { count: pieces.length })}</Badge>
          {missing.length > 0 ? (
            <Badge tone="warning" data-testid="import-left-out">
              {t("leftOut.title", { list: format.list(missing) })}
            </Badge>
          ) : null}
        </span>
      </div>
    </div>
  );
}
