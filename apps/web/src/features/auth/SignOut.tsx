"use client";
/** Connects the sign-out hook to the presentational button. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { SignOutButton } from "./components/SignOutButton";
import { useSignOut } from "./hooks/use-sign-out";

/** Props for {@link SignOut}. */
interface SignOutProps {
  /** Button text; defaults to the plain "Sign out". */
  readonly label?: string;
}

/**
 * Renders the working sign-out control.
 *
 * @param props - An optional label.
 * @returns The control.
 */
export function SignOut({ label }: Readonly<SignOutProps>): ReactElement {
  const t = useTranslations("auth");
  const { signOut, pending } = useSignOut();
  return <SignOutButton label={label ?? t("signOut")} pending={pending} onSignOut={() => void signOut()} />;
}
