"use client";
/** The admin heading and its tab links (users, system size chart, fabric rules), drawn above every admin page. */
import { PageHeader } from "@tafsila/ui";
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
 * Renders the heading and tabs for a given path (the pure part, easy to test).
 *
 * @param props - Current path.
 * @returns The heading and the tab links.
 */
export function AdminTabsView({ pathname }: Readonly<AdminTabsViewProps>): ReactElement {
  const t = useTranslations("admin");
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("heading")} />
      <nav
        aria-label={t("tabs.label")}
        className="inline-flex max-w-full gap-1 self-start overflow-x-auto rounded-md bg-surface-hover p-1"
      >
        {ADMIN_TABS.map((tab) => {
          const active = [tab.href, ...(tab.alsoActiveOn ?? [])].some((href) => isActive(pathname, href));
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-md px-4 text-base font-semibold ${
                active ? "bg-surface text-text shadow-card" : "text-muted hover:text-text"
              }`}
            >
              {t(`tabs.${tab.key}`)}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/**
 * Renders the heading and tabs for the current page.
 *
 * @returns The heading and the tab links.
 */
export function AdminTabs(): ReactElement {
  return <AdminTabsView pathname={usePathname()} />;
}
