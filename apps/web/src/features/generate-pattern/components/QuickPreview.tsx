"use client";
/** The quick preview of the dialog: the real pieces, drafted by the engine worker with this set (never a made-up drawing). */
import { Skeleton } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { PatternThumbnail } from "@/features/pattern-viewer";
import type { Locale } from "@/shared/api";
import { ApiErrorView, routeError } from "@/shared/error-display";
import { previewErrorToApiError, type PreviewState } from "@/shared/pattern-preview";

/** Props for {@link QuickPreview}. */
interface QuickPreviewProps {
  /** True once a design is chosen; before that nothing is drawn. */
  readonly chosen: boolean;
  /** The worker's state. */
  readonly preview: PreviewState;
}

/**
 * Renders what the preview has: a hint before a choice, a skeleton while drafting, the error, or the pieces.
 *
 * @param props - Choice flag and preview state.
 * @returns The preview box.
 */
function PreviewBody({ chosen, preview }: Readonly<QuickPreviewProps>): ReactElement {
  const t = useTranslations("generatePattern.preview");
  const locale = useLocale() as Locale;
  if (!chosen) return <p className="p-6 text-center text-base text-muted">{t("choose")}</p>;
  if (preview.status === "error" && preview.error !== undefined) {
    return <ApiErrorView route={routeError(previewErrorToApiError(preview.error), "load", locale)} />;
  }
  if (preview.scene === undefined) return <Skeleton className="h-full w-full" />;
  return <PatternThumbnail scene={preview.scene} label={t("label")} className="h-full w-full p-3" />;
}

/**
 * Renders the preview pane with its title, the drawing and a note when the checks failed.
 *
 * @param props - Choice flag and preview state.
 * @returns The pane.
 */
export function QuickPreview({ chosen, preview }: Readonly<QuickPreviewProps>): ReactElement {
  const t = useTranslations("generatePattern.preview");
  const failed = chosen && preview.result?.validation.status === "fail";
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label={t("title")}>
      <h3 className="text-sm font-semibold text-muted">{t("title")}</h3>
      <div
        data-testid="quick-preview"
        className="flex h-64 items-center justify-center overflow-hidden rounded-lg border border-line bg-background lg:h-72"
      >
        <PreviewBody chosen={chosen} preview={preview} />
      </div>
      {failed ? (
        <p role="status" className="text-sm text-warning">
          {t("failed")}
        </p>
      ) : null}
      <p className="text-sm text-muted">{t("note")}</p>
    </section>
  );
}
