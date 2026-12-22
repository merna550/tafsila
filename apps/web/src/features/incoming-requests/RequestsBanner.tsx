"use client";
/** The banner above the orders board: "N requests from your link" with a button that opens the drawer. Hidden when nothing is new. */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useNewRequestCount } from "./hooks/use-requests";

/** Props for {@link RequestsBanner}. */
export interface RequestsBannerProps {
  /** Opens the drawer. */
  readonly onOpen: () => void;
}

/**
 * Renders the banner, or nothing at zero.
 *
 * @param props - The open handler.
 * @returns The banner, or null.
 */
export function RequestsBanner({ onOpen }: Readonly<RequestsBannerProps>): ReactElement | null {
  const t = useTranslations("requests");
  const count = useNewRequestCount();
  if (count === 0) return null;
  return (
    <section
      aria-label={t("title")}
      data-testid="requests-banner"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-primary-soft px-4 py-3"
    >
      <p className="text-base font-bold text-text">{t("banner", { count })}</p>
      <Button variant="secondary" onClick={onOpen}>
        {t("review")}
      </Button>
    </section>
  );
}
