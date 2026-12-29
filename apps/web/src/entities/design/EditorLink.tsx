"use client";
/** The way into the editor from a page of a design (issue #550). */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/** Props of {@link EditorLink}. */
interface EditorLinkProps {
  /** The design. */
  readonly designId: string;
  /** The saved version to open. */
  readonly versionId: string;
  /** Name of the design, when several links of a list would read the same. */
  readonly title?: string;
}

/**
 * Renders the link.
 *
 * @param props - The design and the version.
 * @returns The link with a 44 px target.
 */
export function EditorLink({ designId, versionId, title }: Readonly<EditorLinkProps>): ReactElement {
  const t = useTranslations("patternEditor");
  return (
    <Link
      href={`/designs/${designId}/versions/${versionId}/edit`}
      aria-label={title === undefined ? undefined : t("openThis", { title })}
      className="min-h-11 py-2 font-semibold text-primary underline"
      data-testid="open-editor"
    >
      {t("open")}
    </Link>
  );
}
