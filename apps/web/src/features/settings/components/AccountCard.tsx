/** The "My account" section: name field with an explicit save button and the read-only phone row. */
import type { PhoneStatusResponse } from "@tafsila/schemas";
import { Button, Input } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useId, type ReactElement } from "react";
import type { UseFormReturn } from "react-hook-form";
import { isNameErrorKey, type ProfileFormValues } from "../model/profile-form.schema";
import { PhoneRow } from "./PhoneRow";
import { SettingsRow, SettingsSection } from "./SettingsSection";

/** Props for {@link AccountCard}. */
interface AccountCardProps {
  /** The name form from `useProfileForm`. */
  readonly form: UseFormReturn<ProfileFormValues>;
  /** Submit handler. */
  readonly onSubmit: (event?: React.BaseSyntheticEvent) => void;
  /** True while saving. */
  readonly pending: boolean;
  /** True when the name differs from the saved one. */
  readonly changed: boolean;
  /** Phone status, or undefined while it loads or when it could not be read (the row is then left out). */
  readonly phone: PhoneStatusResponse | undefined;
}

/**
 * Renders the account section.
 *
 * @param props - Form, handlers and phone status.
 * @returns The section.
 */
export function AccountCard(props: Readonly<AccountCardProps>): ReactElement {
  const { form, onSubmit, pending, changed, phone } = props;
  const t = useTranslations("settings.account");
  const inputId = useId();
  const message = form.formState.errors.name?.message;
  const error = message !== undefined && isNameErrorKey(message) ? t(message) : message;
  return (
    <SettingsSection id="settings-account" title={t("title")} description={t("subtitle")}>
      <form onSubmit={onSubmit} noValidate>
        <SettingsRow title={<label htmlFor={inputId}>{t("name")}</label>} hint={error ?? t("nameHint")}>
          <div className="flex w-full max-w-sm items-center gap-2 sm:w-auto sm:flex-1 sm:justify-end">
            <Input
              id={inputId}
              autoComplete="name"
              aria-invalid={Boolean(error)}
              className="min-w-0 flex-1"
              {...form.register("name")}
            />
            <Button type="submit" disabled={!changed || pending}>
              {t("save")}
            </Button>
          </div>
        </SettingsRow>
      </form>
      {phone ? <PhoneRow status={phone} /> : null}
    </SettingsSection>
  );
}
