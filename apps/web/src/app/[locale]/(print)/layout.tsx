/** Layout of the print pages: the session check only, no app frame, so the browser prints the sheet and nothing else. */
import type { ReactElement, ReactNode } from "react";
import { requireSignedIn } from "@/shared/auth/server";

/**
 * Sends signed-out visitors to sign-in and renders the page bare for everyone else.
 *
 * @param props - The page.
 * @param props.children - Page to render.
 * @returns The page.
 */
export default async function PrintLayout({
  children,
}: Readonly<{ children: ReactNode }>): Promise<ReactElement> {
  await requireSignedIn();
  return <>{children}</>;
}
