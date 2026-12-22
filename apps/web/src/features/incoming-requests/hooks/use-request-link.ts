"use client";
/** Hook that gives the workshop's public request link for the drawer footer: its text and a copy action; nothing when the link is off. */
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useWorkshopProfile } from "@/features/workshop-profile";

/** The link as the footer shows it. */
export interface RequestLink {
  /** Link without the scheme. */
  readonly text: string;
  /** Copies the full link and says so. */
  readonly copy: () => Promise<void>;
}

/**
 * Reads the link from the workshop profile.
 *
 * @param available - Public links are on in this environment (REQUEST_LINK_PUBLIC_ENABLED).
 * @returns The link, or null while loading, when the workshop's link is off or public links are off.
 */
export function useRequestLink(available: boolean): RequestLink | null {
  const t = useTranslations("requests.link");
  const { showToast } = useToast();
  const profile = useWorkshopProfile().data;
  if (!available || !profile?.requestLinkEnabled || !profile.slug) return null;
  const path = `/w/${profile.slug}`;
  return {
    text: `${window.location.host}${path}`,
    copy: async () => {
      try {
        await navigator.clipboard.writeText(`${window.location.origin}${path}`);
        showToast({ title: t("copied"), tone: "success" });
      } catch {
        showToast({ title: t("copyFailed"), tone: "danger" });
      }
    },
  };
}
