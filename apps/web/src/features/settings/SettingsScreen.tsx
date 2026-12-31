"use client";
/** The /settings screen: account (name, phone), display, workshop link, plan note, delete account and sign out. */
import type { Profile } from "@tafsila/schemas";
import { PageHeader } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { SignOut } from "../auth";
import { DataState } from "@/shared/data-state";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { AccountCard } from "./components/AccountCard";
import { DeleteAccountCard } from "./components/DeleteAccountCard";
import { DeleteAccountDialog } from "./components/DeleteAccountDialog";
import { DisplayCard } from "./components/DisplayCard";
import { WorkshopCard } from "./components/WorkshopCard";
import { useDeleteAccount } from "./hooks/use-delete-account";
import { usePhone, useProfile } from "./hooks/use-profile";
import { useProfileForm } from "./hooks/use-profile-form";
import { useSwitchLanguage } from "./hooks/use-switch-language";

/**
 * Shows the cards once the profile has loaded.
 *
 * @param props - The loaded profile.
 * @param props.profile - The profile.
 * @returns The cards.
 */
function SettingsContent({ profile }: Readonly<{ profile: Profile }>): ReactElement {
  const locale = useLocale() as AppLocale;
  const tSession = useTranslations("settings.session");
  const [deleting, setDeleting] = useState(false);
  const { form, onSubmit, pending, changed } = useProfileForm(profile);
  const phone = usePhone();
  const language = useSwitchLanguage();
  const remove = useDeleteAccount();
  return (
    <div className="flex flex-col gap-8">
      <AccountCard form={form} onSubmit={onSubmit} pending={pending} changed={changed} phone={phone.data} />
      <DisplayCard current={language.current} onSelect={language.switchTo} />
      <WorkshopCard />
      <DeleteAccountCard
        onOpen={() => setDeleting(true)}
        signOut={<SignOut label={tSession("signOutButton")} />}
      />
      <DeleteAccountDialog
        open={deleting}
        onOpenChange={setDeleting}
        onConfirm={() => void remove.confirm().then((done) => (done ? undefined : setDeleting(false)))}
        pending={remove.pending}
        locale={locale}
        dir={DIRECTION[locale]}
      />
    </div>
  );
}

/**
 * Loads the profile and renders the screen.
 *
 * @returns The screen.
 */
export function SettingsScreen(): ReactElement {
  const t = useTranslations("settings");
  const profile = useProfile();
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      <PageHeader title={t("title")} description={t("description")} />
      <DataState
        isPending={profile.isPending}
        error={profile.error}
        isEmpty={false}
        onRetry={() => void profile.refetch()}
      >
        {profile.data ? <SettingsContent profile={profile.data} /> : null}
      </DataState>
    </div>
  );
}
