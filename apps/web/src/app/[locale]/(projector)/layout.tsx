/** Layout of the projector pages: a server-side session check and nothing else, so the page has no app navigation (issue #285). */
import type { ReactElement, ReactNode } from "react";
import { getLocale } from "next-intl/server";
import { DEFAULT_AFTER_SIGN_IN } from "@/shared/auth/safe-next";
import { getSessionUser } from "@/shared/auth/server";
import { redirect } from "@/shared/i18n";

/**
 * Sends signed-out visitors to sign-in and renders the page for everyone else.
 *
 * @param props - The page.
 * @param props.children - Page to render.
 * @returns The page.
 */
export default async function ProjectorLayout({
  children,
}: Readonly<{ children: ReactNode }>): Promise<ReactElement> {
  const user = await getSessionUser();
  if (!user)
    redirect({
      href: `/sign-in?next=${encodeURIComponent(DEFAULT_AFTER_SIGN_IN)}`,
      locale: await getLocale(),
    });
  return <>{children}</>;
}
