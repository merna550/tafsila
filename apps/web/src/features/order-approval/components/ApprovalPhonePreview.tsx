/** A phone frame showing the client's page as she sees it: the frozen specs, and the two buttons (decoration only here). */
import type { ApprovalSnapshot } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { SpecRows } from "@/features/client-approval";
import { useProfile } from "@/features/settings";

/** Props for {@link ApprovalPhonePreview}. */
export interface ApprovalPhonePreviewProps {
  /** The spec the live link froze. */
  readonly snapshot: ApprovalSnapshot;
}

/**
 * Draws the preview. The spec rows are the client page's own, so the two cannot differ; the buttons are inert because this
 * is a picture of her page, not her page.
 *
 * @param props - The snapshot.
 * @returns The preview.
 */
export function ApprovalPhonePreview({ snapshot }: Readonly<ApprovalPhonePreviewProps>): ReactElement {
  const t = useTranslations("orderApproval.preview");
  const tClient = useTranslations("clientApproval");
  const workshopName = useProfile().data?.name?.trim() ?? "";
  return (
    <figure className="m-0 flex flex-col gap-3">
      <figcaption className="text-sm text-muted">{t("caption")}</figcaption>
      <div className="mx-auto w-full max-w-sm rounded-3xl border-8 border-text bg-background p-4">
        <div className="flex flex-col gap-3" aria-hidden={false}>
          <p className="m-0 text-sm text-muted">{workshopName || t("workshop")}</p>
          <h2 className="m-0 text-xl font-bold text-text">{tClient("title")}</h2>
          <div className="flex h-28 items-center justify-center rounded-md bg-primary-soft text-sm text-primary">
            {t("photo")}
          </div>
          <div className="rounded-md border border-border bg-surface px-3">
            <SpecRows snapshot={snapshot} />
          </div>
          <span className="rounded-md bg-primary px-4 py-3 text-center font-semibold text-on-primary">
            {t("approve")}
          </span>
          <span className="rounded-md border border-border bg-surface px-4 py-3 text-center font-semibold text-text">
            {t("note")}
          </span>
          <p className="m-0 text-xs text-muted">{tClient("caution")}</p>
        </div>
      </div>
    </figure>
  );
}
