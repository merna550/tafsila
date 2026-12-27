/** Heading of the designs list: the title with the number of designs, a description, and the "from a photo" and "new pattern" actions. */
import { BUTTON_VARIANT_CLASSES, PageHeader } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { Link } from "@/shared/i18n";

/** Props for {@link DesignsHeading}. */
interface DesignsHeadingProps {
  /** Number of designs, or null while loading. */
  readonly total: number | null;
  /** The "new pattern" link; when absent (first visit) the heading has no actions. */
  readonly action?: ReactNode;
}

/**
 * Renders the page header of the list.
 *
 * @param props - Count and action.
 * @returns The header.
 */
export function DesignsHeading({ total, action }: Readonly<DesignsHeadingProps>): ReactElement {
  const t = useTranslations("designs");
  return (
    <PageHeader
      title={
        <>
          {t("title")}{" "}
          {total === null ? null : (
            <span className="text-base font-normal text-muted">{t("count", { count: total })}</span>
          )}
        </>
      }
      description={t("description")}
      actions={
        action === undefined ? undefined : (
          <>
            <Link
              href="/designs/new/photos"
              className={`inline-flex min-h-11 items-center justify-center rounded-md px-5 text-base font-semibold focus-visible:outline-2 focus-visible:outline-focus ${BUTTON_VARIANT_CLASSES.secondary}`}
            >
              {t("fromPhoto")}
            </Link>
            {action}
          </>
        )
      }
    />
  );
}
