"use client";
/** The public request page of a workshop: its summary, then the form, then the thank-you. No account, no shell. */
import { Skeleton, EmptyState } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { RequestForm } from "./components/RequestForm";
import { RequestSent } from "./components/RequestSent";
import { PublicWorkshopCard } from "./components/PublicWorkshopCard";
import { usePublicWorkshop } from "./hooks/use-public-workshop";
import { useRequestForm } from "./hooks/use-request-form";

/** Props for {@link PublicRequestScreen}. */
export interface PublicRequestScreenProps {
  /** The workshop's link name from the URL. */
  readonly slug: string;
}

/**
 * Renders the page for one workshop; an unknown or switched-off link reads as "not found" (the two look the same).
 *
 * @param props - The link name.
 * @returns The page content.
 */
export function PublicRequestScreen({ slug }: Readonly<PublicRequestScreenProps>): ReactElement {
  const t = useTranslations("publicRequest");
  const query = usePublicWorkshop(slug);
  const form = useRequestForm(slug);
  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (query.isError || !query.data) {
    return <EmptyState title={t("notFound.title")} description={t("notFound.body")} />;
  }
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-6">
      <PublicWorkshopCard workshop={query.data} />
      {form.sent ? (
        <RequestSent workshopName={query.data.displayName} photosFailed={form.sent.photosFailed} />
      ) : (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold text-text">{t("form.title")}</h2>
          <RequestForm form={form} />
        </section>
      )}
    </main>
  );
}
