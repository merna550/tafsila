/** The "Account" section: sign out of this device and delete the account (the button opens the confirmation dialog). */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { SettingsRow, SettingsSection } from "./SettingsSection";

/** Props for {@link DeleteAccountCard}. */
interface DeleteAccountCardProps {
  /** Opens the confirmation dialog. */
  readonly onOpen: () => void;
  /** The working sign-out button (it needs the auth context, so the screen supplies it). */
  readonly signOut: ReactNode;
}

/**
 * Renders the section.
 *
 * @param props - The open handler and the sign-out button.
 * @returns The section.
 */
export function DeleteAccountCard({ onOpen, signOut }: Readonly<DeleteAccountCardProps>): ReactElement {
  const t = useTranslations("deleteAccount");
  const ts = useTranslations("settings.session");
  return (
    <SettingsSection id="settings-delete" title={ts("title")} description={ts("subtitle")}>
      <SettingsRow title={ts("signOut")} hint={ts("signOutHint")}>
        {signOut}
      </SettingsRow>
      <SettingsRow title={t("title")} hint={t("description")} titleClassName="text-danger">
        <Button
          variant="secondary"
          className="border border-danger bg-surface! text-danger!"
          onClick={onOpen}
        >
          {t("open")}
        </Button>
      </SettingsRow>
    </SettingsSection>
  );
}
