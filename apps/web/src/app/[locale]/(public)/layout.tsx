/** Layout of the public pages (no account): keeps them out of search results and sends no referrer, so a shared link is not leaked onward. */
import type { Metadata } from "next";
import type { ReactNode } from "react";

/** Public pages are never indexed and never pass the address on. */
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

/**
 * Renders the page as it is; the locale layout already frames it.
 *
 * @param props - The page.
 * @param props.children - Page to render.
 * @returns The page.
 */
export default function PublicLayout({ children }: Readonly<{ children: ReactNode }>): ReactNode {
  return children;
}
