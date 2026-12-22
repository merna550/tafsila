/** The reports route: composes the reports feature with the kind and client a link names (the client page's "period report" button). */
import type { ReactElement } from "react";
import { ReportsScreen } from "@/features/reports";

/**
 * Renders the reports screen.
 *
 * @param props - Route search params.
 * @param props.searchParams - May hold `kind` and `client`.
 * @returns The page.
 */
export default async function ReportsPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ kind?: string; client?: string }> }>): Promise<ReactElement> {
  const { kind, client } = await searchParams;
  return <ReportsScreen initialKind={kind} initialClientId={client} />;
}
