/** Shows the approval link once, right after it was made, with "copy" and "send on WhatsApp". The URL lives only in the props: nowhere else. */
import { Button, Card, useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link ApprovalLinkCard}. */
export interface ApprovalLinkCardProps {
  /** The full URL with the token. */
  readonly url: string;
  /** Opens WhatsApp with the link. */
  readonly onWhatsApp: (url: string) => void;
  /** Hides the card (and so forgets the URL). */
  readonly onDone: () => void;
}

/**
 * The card. The URL is in a read-only field so it can be selected, and nothing writes it to the address bar, storage or analytics.
 *
 * @param props - The URL and the handlers.
 * @returns The card.
 */
export function ApprovalLinkCard({ url, onWhatsApp, onDone }: Readonly<ApprovalLinkCardProps>): ReactElement {
  const t = useTranslations("orderApproval.link");
  const { showToast } = useToast();
  /**
   * Copies the link and says so.
   *
   * @returns Nothing.
   */
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(url);
      showToast({ title: t("copied"), tone: "success" });
    } catch {
      showToast({ title: t("copyFailed"), tone: "danger" });
    }
  };
  return (
    <Card title={t("title")}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-sm text-muted">{t("once")}</p>
        <input
          readOnly
          dir="ltr"
          aria-label={t("urlLabel")}
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-text"
        />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void copy()}>{t("copy")}</Button>
          <Button variant="secondary" onClick={() => onWhatsApp(url)}>
            {t("whatsapp")}
          </Button>
          <Button variant="secondary" onClick={onDone}>
            {t("done")}
          </Button>
        </div>
      </div>
    </Card>
  );
}
