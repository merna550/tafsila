/** What the client sees after the request arrived: a thank-you, and a note when a photo did not upload. */
import { Card } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link RequestSent}. */
export interface RequestSentProps {
  /** The workshop's name. */
  readonly workshopName: string;
  /** Photos that did not upload (the request itself arrived). */
  readonly photosFailed: number;
}

/**
 * Renders the success state.
 *
 * @param props - The workshop name and how many photos failed.
 * @returns The card.
 */
export function RequestSent({ workshopName, photosFailed }: Readonly<RequestSentProps>): ReactElement {
  const t = useTranslations("publicRequest.sent");
  return (
    <Card>
      <div role="status" className="flex flex-col gap-2 text-center">
        <h2 className="text-xl font-bold text-text">{t("title")}</h2>
        <p className="text-text">{t("body", { workshop: workshopName })}</p>
        {photosFailed > 0 ? (
          <p className="text-sm font-semibold text-warning">{t("photosFailed", { n: photosFailed })}</p>
        ) : null}
      </div>
    </Card>
  );
}
