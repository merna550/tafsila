/** The buttons under the preview: print or save as PDF, and send on WhatsApp. */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link ReportActions}. */
interface ReportActionsProps {
  /** False while the form is not valid (no client, bad days). */
  readonly ready: boolean;
  /** True while a report is being issued, so a double press cannot take two numbers. */
  readonly issuing: boolean;
  /** Issues the report and opens WhatsApp. */
  readonly onWhatsApp: () => void;
  /** Issues the report and opens its print page. */
  readonly onPrint: () => void;
}

/**
 * Renders the two buttons; every one needs a valid form.
 *
 * @param props - The state and the handlers.
 * @returns The button row.
 */
export function ReportActions({
  ready,
  issuing,
  onWhatsApp,
  onPrint,
}: Readonly<ReportActionsProps>): ReactElement {
  const t = useTranslations("reports.actions");
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button onClick={onPrint} disabled={!ready || issuing} data-action="print">
        {t("print")}
      </Button>
      <Button variant="secondary" onClick={onWhatsApp} disabled={!ready || issuing} data-action="whatsapp">
        {t("whatsapp")}
      </Button>
    </div>
  );
}
