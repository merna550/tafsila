/** Sign-up screen (FR-AUTH-01): email and password, optional Google. */
import { loadPublicConfig } from "@tafsila/config";
import { getTranslations } from "next-intl/server";
import type { ReactElement } from "react";
import { AuthCard, AuthHeading, AuthSwitchLink, GoogleButton, SignUpForm } from "@/features/auth";

/**
 * Renders the sign-up screen.
 *
 * @returns The heading, card and switch link.
 */
export default async function SignUpPage(): Promise<ReactElement> {
  const t = await getTranslations("auth.signUp");
  return (
    <>
      <AuthHeading title={t("title")} subtitle={t("subtitle")} />
      <AuthCard>
        {loadPublicConfig().authGoogleEnabled ? <GoogleButton next={null} /> : null}
        <SignUpForm />
      </AuthCard>
      <AuthSwitchLink active="signUp" />
    </>
  );
}
