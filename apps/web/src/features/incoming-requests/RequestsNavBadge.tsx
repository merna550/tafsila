"use client";
/** The count badge on the sidebar entry "Orders" (where the requests banner lives); hidden at zero. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useNewRequestCount } from "./hooks/use-requests";

/**
 * Renders the number of new requests, or nothing at zero.
 *
 * @returns The badge, or null.
 */
export function RequestsNavBadge(): ReactElement | null {
  const t = useTranslations("requests");
  const count = useNewRequestCount();
  if (count === 0) return null;
  return (
    <span
      data-testid="requests-badge"
      aria-label={t("badgeLabel", { count })}
      className="ms-2 rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-on-primary"
    >
      {count}
    </span>
  );
}
