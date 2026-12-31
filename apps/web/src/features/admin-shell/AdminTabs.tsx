"use client";
/** The admin tab links (users, system size chart, fabric rules) as an underlined row, drawn under the title of every admin page. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link, usePathname } from "@/shared/i18n";
import { isActive } from "@/shared/layout";

/** One tab of the admin area. */
interface AdminTab {
  /** Key under `admin.tabs` in messages. */
  readonly key: "users" | "sizes" | "rules";
  /** Path without the language prefix. */
  readonly href: string;
  /** Other paths that belong to the same tab (the fabric catalogue belongs to "rules"). */
  readonly alsoActiveOn?: readonly string[];
}

/** The tabs that exist, in order. */
export const ADMIN_TABS: readonly AdminTab[] = [
  { key: "users", href: "/admin/users" },
  { key: "sizes", href: "/admin/sizes" },
  { key: "rules", href: "/admin/fabrics", alsoActiveOn: ["/admin/fabric-rules"] },
];

/** Props for {@link AdminTabsView}. */
export interface AdminTabsViewProps {
  /** Current path without the language prefix. */
  readonly pathname: string;
}

/**
 * Renders the tabs for a given path (the pure part, easy to test).
 *
 * @param props - Current path.
 * @returns The tab links.
 */
export function AdminTabsView({ pathname }: Readonly<AdminTabsViewProps>): ReactElement {
  const t = useTranslations("admin");
  return (
    <nav aria-label={t("tabs.label")} className="flex flex-wrap gap-1 border-b border-line">
      {ADMIN_TABS.map((tab) => {
        const active = [tab.href, ...(tab.alsoActiveOn ?? [])].some((href) => isActive(pathname, href));
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px flex min-h-11 items-center whitespace-nowrap border-b-2 px-4 text-base ${
              active
                ? "border-primary font-semibold text-text"
                : "border-transparent text-muted hover:text-text"
            }`}
          >
            {t(`tabs.${tab.key}`)}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Renders the tabs for the current page.
 *
 * @returns The tab links.
 */
export function AdminTabs(): ReactElement {
  return <AdminTabsView pathname={usePathname()} />;
}
