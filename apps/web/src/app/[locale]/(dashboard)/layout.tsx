/** Layout of signed-in pages: a server-side session check, the second line of defence behind the proxy guard. */
import type { ReactElement, ReactNode } from "react";
import { requireSignedIn } from "@/shared/auth/server";
import { AppNav } from "@/shared/layout";

/**
 * Sends signed-out visitors to sign-in and renders the page for everyone else.
 *
 * @param props - The page.
 * @param props.children - Page to render.
 * @returns The page.
 */
export default async function DashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>): Promise<ReactElement> {
  const { initial, isAdmin } = await requireSignedIn();
  return (
    <>
      <AppNav initial={initial} isAdmin={isAdmin} />
      <div className="px-4 py-6">{children}</div>
    </>
  );
}
