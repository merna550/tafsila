/** Dev-only: the real print page of a report, without a sign-in (the API is mocked by the screenshot script); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { ReportPrintScreen } from "@/features/reports";

/**
 * Shows the print page of a mocked report.
 *
 * @returns The page.
 */
export default function ReportPrintLivePage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return (
    <Suspense>
      <ReportPrintScreen id="00000000-0000-4000-8000-0000000000f1" />
    </Suspense>
  );
}
