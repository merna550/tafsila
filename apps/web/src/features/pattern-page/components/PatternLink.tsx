"use client";
/** The link from the design editor to the pattern page. */
import { ButtonLink } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";
import { patternHref } from "../model/page-request";

/**
 * Renders "View pattern" for a design, keeping the client in the URL.
 *
 * @param props - Component props.
 * @param props.designId - The design.
 * @param props.clientId - The client from the editor URL, if any.
 * @returns The link.
 */
export function PatternLink({
  designId,
  clientId,
}: Readonly<{ designId: string; clientId?: string }>): ReactElement {
  const t = useTranslations("patternPage");
  return (
    <ButtonLink asChild variant="primary">
      <Link
        href={patternHref(designId, clientId === undefined ? {} : { clientId })}
        data-testid="view-pattern"
      >
        {t("viewPattern")}
      </Link>
    </ButtonLink>
  );
}
