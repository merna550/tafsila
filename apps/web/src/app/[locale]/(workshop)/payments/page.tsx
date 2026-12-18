/** The payments route: collected, owed and late money, and every movement. */
import type { ReactElement } from "react";
import { PaymentsScreen } from "@/features/payments";

/**
 * Renders the payments screen.
 *
 * @returns The page.
 */
export default function PaymentsPage(): ReactElement {
  return <PaymentsScreen />;
}
