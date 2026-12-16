/** The workshop's public request page `/{locale}/w/{slug}`: no sign-in; 404 when public links are off or the slug cannot be a workshop. */
import { isRequestLinkPublic } from "@tafsila/config";
import { isValidWorkshopSlug } from "@tafsila/schemas";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { PublicRequestScreen } from "@/features/public-request";

/**
 * Renders the page for one workshop.
 *
 * @param props - Route params.
 * @param props.params - Holds the workshop's link name.
 * @returns The page.
 */
export default async function PublicWorkshopPage({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>): Promise<ReactElement> {
  const { slug } = await params;
  if (!isRequestLinkPublic() || !isValidWorkshopSlug(slug)) notFound();
  return <PublicRequestScreen slug={slug} />;
}
