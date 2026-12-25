"use client";
/** The line under the card that moves between sign-in and sign-up; a link, so each screen keeps its own URL. */
import { Link as UiLink } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/** Props for {@link AuthSwitchLink}. */
interface AuthSwitchLinkProps {
  /** The screen that is open; the link leads to the other one. */
  readonly active: "signIn" | "signUp";
}

/**
 * Renders "No account? Create account" on sign-in and "Have an account? Sign in" on sign-up.
 *
 * @param props - The open screen.
 * @returns The line.
 */
export function AuthSwitchLink({ active }: Readonly<AuthSwitchLinkProps>): ReactElement {
  const t = useTranslations("auth");
  const toSignUp = active === "signIn";
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-1.5 text-base text-muted">
      {t(toSignUp ? "signIn.noAccount" : "signUp.haveAccount")}
      <UiLink asChild className="inline-flex min-h-11 items-center font-semibold">
        <Link href={toSignUp ? "/sign-up" : "/sign-in"}>
          {t(toSignUp ? "signIn.createAccount" : "signUp.signInLink")}
        </Link>
      </UiLink>
    </p>
  );
}
