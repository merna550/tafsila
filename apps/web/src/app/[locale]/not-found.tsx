/** The 404 page in the design system: also what a signed-in non-admin sees on /admin, so the admin area is not advertised. */
import { ButtonLink, EmptyState } from "@tafsila/ui";
import { getTranslations } from "next-intl/server";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/**
 * Renders "page not found" with a link home.
 *
 * @returns The page.
 */
export default async function NotFoundPage(): Promise<ReactElement> {
  const t = await getTranslations("notFound");
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <EmptyState
        title={t("title")}
        description={t("description")}
        action={
          <ButtonLink asChild variant="primary">
            <Link href="/">{t("home")}</Link>
          </ButtonLink>
        }
      />
    </div>
  );
}
