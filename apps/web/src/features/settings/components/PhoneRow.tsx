/** Read-only phone row: the number (always left-to-right) with a verified tick, or a link to verify it. */
import type { PhoneStatusResponse } from "@tafsila/schemas";
import { Badge, CheckIcon, ButtonLink } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";
import { internationalPhone } from "../model/phone-view";
import { SettingsRow } from "./SettingsSection";

/** Props for {@link PhoneRow}. */
interface PhoneRowProps {
  /** The phone status from GET /api/phone. */
  readonly status: PhoneStatusResponse;
}

/**
 * Renders the phone row.
 *
 * @param props - The phone status.
 * @returns The row.
 */
export function PhoneRow({ status }: Readonly<PhoneRowProps>): ReactElement {
  const t = useTranslations("settings.phone");
  const verified = status.verified && status.phone !== null;
  const number = status.phone ? internationalPhone(status.phone) : t("none");
  if (verified) {
    return (
      <SettingsRow
        title={t("label")}
        hint={
          <span dir="ltr" className="inline-block text-start">
            {number}
          </span>
        }
      >
        <Badge tone="success" className="gap-1.5 py-1">
          <CheckIcon className="size-4" />
          {t("verified")}
        </Badge>
      </SettingsRow>
    );
  }
  return (
    <SettingsRow
      title={t("label")}
      hint={
        <>
          <span dir="ltr" className="inline-block text-start">
            {number}
          </span>
          {" · "}
          {t("notVerified")}
        </>
      }
    >
      <ButtonLink asChild variant="secondary">
        <Link href="/verify">{t("verify")}</Link>
      </ButtonLink>
    </SettingsRow>
  );
}
