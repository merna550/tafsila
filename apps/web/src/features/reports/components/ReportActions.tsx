/** The buttons under the form: preview, send on WhatsApp and print. */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link ReportActions}. */
interface ReportActionsProps {
  /** False while the form is not valid (no client, bad days). */
  readonly ready: boolean;
  /** True while a report is being issued, so a double press cannot take two numbers. */
  readonly issuing: boolean;
  /** Shows the preview. */
  readonly onPreview: () => void;
  /** Issues the report and opens WhatsApp. */
  readonly onWhatsApp: () => void;
  /** Issues the report and opens its print page. */
  readonly onPrint: () => void;
}

/**
 * Renders the three buttons; every one needs a valid form.
 *
 * @param props - The state and the handlers.
 * @returns The button row.
 */
export function ReportActions({
  ready,
  issuing,
  onPreview,
  onWhatsApp,
  onPrint,
}: Readonly<ReportActionsProps>): ReactElement {
  const t = useTranslations("reports.actions");
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5">
      <Button onClick={onPreview} disabled={!ready} data-action="preview">
        {t("preview")}
      </Button>
      <Button variant="secondary" onClick={onWhatsApp} disabled={!ready || issuing} data-action="whatsapp">
        {t("whatsapp")}
      </Button>
      <Button variant="secondary" onClick={onPrint} disabled={!ready || issuing} data-action="print">
        {t("print")}
      </Button>
    </div>
  );
}
