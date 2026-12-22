/** The footer of the drawer: the workshop's public link and a button that copies it. */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link RequestLinkFooter}. */
export interface RequestLinkFooterProps {
  /** The link as shown, without the scheme (for example `tafsila.app/w/mona`). */
  readonly link: string;
  /** Copies the full link. */
  readonly onCopy: () => void;
}

/**
 * Renders the link and the copy button.
 *
 * @param props - The link text and the copy handler.
 * @returns The footer content.
 */
export function RequestLinkFooter({ link, onCopy }: Readonly<RequestLinkFooterProps>): ReactElement {
  const t = useTranslations("requests.link");
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-3">
      <Button variant="secondary" onClick={onCopy}>
        {t("copy")}
      </Button>
      <span className="flex min-w-0 items-center gap-2 text-sm text-muted">
        <span className="shrink-0">{t("label")}</span>
        <bdi dir="ltr" className="truncate">
          {link}
        </bdi>
      </span>
    </div>
  );
}
