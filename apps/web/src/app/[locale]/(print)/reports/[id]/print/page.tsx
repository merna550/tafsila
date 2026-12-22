/** The print page of an issued report: an A4 sheet without the app frame. */
import { Suspense, type ReactElement } from "react";
import { ReportPrintScreen } from "@/features/reports";

/**
 * Renders the print page of one report.
 *
 * @param props - Route params.
 * @param props.params - Holds the report id.
 * @returns The page.
 */
export default async function ReportPrintPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>): Promise<ReactElement> {
  const { id } = await params;
  return (
    <Suspense>
      <ReportPrintScreen id={id} />
    </Suspense>
  );
}
