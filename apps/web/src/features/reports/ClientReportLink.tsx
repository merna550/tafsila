/** The client page's "period report" button: opens the reports screen with the client's statement and her chosen. */
import { ButtonLink } from "@tafsila/ui";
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
    <ButtonLink asChild variant="secondary"><Link
      href={`/reports?kind=client_statement&client=${encodeURIComponent(clientId)}`}
    >
      {t("clientButton")}
    </Link></ButtonLink>
  );
}
