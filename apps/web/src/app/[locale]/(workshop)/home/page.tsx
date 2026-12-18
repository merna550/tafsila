/** The workshop home route: the morning screen inside the workshop shell. */
import type { ReactElement } from "react";
import { WorkshopHomeScreen } from "@/features/workshop-home";

/**
 * Renders the workshop home.
 *
 * @returns The page.
 */
export default function WorkshopHomePage(): ReactElement {
  return <WorkshopHomeScreen />;
}
