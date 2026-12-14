/** Server-only: the signed-in check shared by the layouts of signed-in pages. */
import { getLocale } from "next-intl/server";
import { redirect } from "@/shared/i18n";
import { getSessionRole, getSessionUser } from "./session";

/** What a signed-in layout needs to know about the visitor. */
export interface SignedInVisitor {
  /** First letter of the e-mail, upper case; empty when unknown. */
  readonly initial: string;
  /** True for admins (read from the session token). */
  readonly isAdmin: boolean;
}

/**
 * Sends a signed-out visitor to sign-in (the second line of defence behind the proxy guard) and describes everyone else.
 *
 * @returns The initial and role of the signed-in visitor.
 */
export async function requireSignedIn(): Promise<SignedInVisitor> {
  const user = await getSessionUser();
  if (!user) redirect({ href: "/sign-in?next=%2Fdashboard", locale: await getLocale() });
  return {
    initial: (user?.email ?? "").trim().charAt(0).toUpperCase(),
    isAdmin: (await getSessionRole()) === "admin",
  };
}
