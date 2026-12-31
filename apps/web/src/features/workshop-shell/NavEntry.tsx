"use client";
/** One sidebar entry: icon, name, the new-requests badge on Orders, and the current-page highlight. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { RequestsNavBadge } from "@/features/incoming-requests";
import { Link } from "@/shared/i18n";
import { isActive, type NavItem } from "@/shared/layout";
import { NavIcon } from "./nav-icons";

/**
 * Renders the link of an entry; Admin is current on every `/admin` page.
 *
 * @param props - The entry and the current path.
 * @param props.item - The entry.
 * @param props.pathname - Current path without the language prefix.
 * @returns The link.
 */
export function NavEntry({ item, pathname }: Readonly<{ item: NavItem; pathname: string }>): ReactElement {
  const nav = useTranslations("nav");
  const active = isActive(pathname, item.key === "admin" ? "/admin" : item.href);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`press flex min-h-11 items-center gap-3 whitespace-nowrap rounded-md px-3 text-base font-medium transition-colors duration-fast ${
        active ? "bg-surface text-text" : "text-background/85 hover:bg-background/10"
      }`}
    >
      <NavIcon name={item.key} />
      {nav(item.key)}
      {item.key === "orders" ? <RequestsNavBadge /> : null}
    </Link>
  );
}
