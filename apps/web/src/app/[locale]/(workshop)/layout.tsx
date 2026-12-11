/** Layout of the workshop area: the session check, the indigo theme scope and the sidebar shell. */
import type { ReactElement, ReactNode } from "react";
import { requireSignedIn } from "@/shared/auth/server";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Sends signed-out visitors to sign-in and frames the page for everyone else.
 *
 * @param props - The page.
 * @param props.children - Page to render.
 * @returns The page inside the workshop shell.
 */
export default async function WorkshopLayout({
  children,
}: Readonly<{ children: ReactNode }>): Promise<ReactElement> {
  const { initial, isAdmin } = await requireSignedIn();
  return (
    <WorkshopShell initial={initial} isAdmin={isAdmin}>
      {children}
    </WorkshopShell>
  );
}
