/** Layout of the pattern editor: the session check only, because the editor fills the screen with its own frame. */
import type { ReactElement, ReactNode } from "react";
import { requireSignedIn } from "@/shared/auth/server";

/**
 * Sends signed-out visitors to sign-in and renders the page bare for everyone else.
 *
 * @param props - The page.
 * @param props.children - Page to render.
 * @returns The page.
 */
export default async function EditorLayout({
  children,
}: Readonly<{ children: ReactNode }>): Promise<ReactElement> {
  await requireSignedIn();
  return <>{children}</>;
}
