"use client";
/** Hook behind the "send on WhatsApp" and "print" buttons: each issues the report first (number and log), then hands it over. */
import type { CreateReportInput, IssuedReport } from "@tafsila/schemas";
import { buildWhatsAppLink, isE164Phone } from "@tafsila/utils";
import { useLocale, useTranslations } from "next-intl";
import { useMoney } from "@/entities/order";
import { useApiErrorHandler } from "@/shared/error-display";
import { useRouter } from "@/shared/i18n";
import type { DateLocale } from "@/shared/format";
import { reportMessageText } from "../model/report-message";
import { useIssueReport } from "./use-issue-report";

/** What the buttons call. */
export interface ReportSend {
  /** True while a report is being issued. */
  readonly issuing: boolean;
  /** Issues the report as "whatsapp" and opens WhatsApp with its text. */
  readonly sendWhatsApp: (input: CreateReportInput) => Promise<void>;
  /** Issues the report as "print" and opens its print page, which opens the print dialog. */
  readonly print: (input: CreateReportInput) => Promise<void>;
}

/**
 * The phone WhatsApp should open, or null to let WhatsApp ask for the contact.
 *
 * @param issued - The issued report.
 * @returns A stored E.164 number, or null.
 */
function phoneOf(issued: IssuedReport): string | null {
  const phone = issued.report.kind === "workshop_income" ? null : issued.report.client.phone;
  return phone !== null && isE164Phone(phone) ? phone : null;
}

/**
 * Builds the two send actions.
 *
 * @returns The actions and the busy flag.
 */
export function useReportSend(): ReportSend {
  const issue = useIssueReport();
  const handleError = useApiErrorHandler();
  const router = useRouter();
  const t = useTranslations("reports.message");
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  /**
   * Issues, and tells the user when it fails.
   *
   * @param input - The report to issue.
   * @returns The issued report, or null after the error toast.
   */
  const issueOrNull = async (input: CreateReportInput): Promise<IssuedReport | null> => {
    try {
      return await issue.mutateAsync(input);
    } catch (error) {
      handleError(error, "action");
      return null;
    }
  };
  return {
    issuing: issue.isPending,
    sendWhatsApp: async (input) => {
      const issued = await issueOrNull({ ...input, sentVia: "whatsapp" });
      if (issued === null) return;
      const text = reportMessageText(issued.report, issued.number, {
        locale,
        money,
        t: (key, values) => t(key, values),
      });
      window.open(buildWhatsAppLink(phoneOf(issued), text), "_blank", "noopener");
    },
    print: async (input) => {
      const issued = await issueOrNull({ ...input, sentVia: "print" });
      if (issued !== null) router.push(`/reports/${issued.id}/print?auto=1`);
    },
  };
}
