/** The client page's "period report" button: opens the reports screen with the client's statement and her chosen. */
import { BUTTON_VARIANT_CLASSES } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/**
 * Renders a link styled as a secondary button.
 *
 * @param props - The client.
 * @param props.clientId - Client id.
 * @returns The link.
 */
export function ClientReportLink({ clientId }: Readonly<{ clientId: string }>): ReactElement {
  const t = useTranslations("reports");
  return (
    <Link
      href={`/reports?kind=client_statement&client=${encodeURIComponent(clientId)}`}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 text-base font-semibold focus-visible:outline-2 focus-visible:outline-focus ${BUTTON_VARIANT_CLASSES.secondary}`}
    >
      {t("clientButton")}
    </Link>
  );
}
