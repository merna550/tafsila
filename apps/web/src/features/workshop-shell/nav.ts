/** The workshop sidebar: its sections and entries, and which paths belong to the workshop area. */
import { ADMIN_NAV_ITEM, NAV_ITEMS, type NavItem } from "@/shared/layout";

/** A titled group of entries in the sidebar. */
export interface WorkshopSection {
  /** Key under `workshopShell.sections` in messages. */
  readonly key: "workshop" | "money" | "patterns" | "account";
  /** Entries of the group, in order. */
  readonly items: readonly NavItem[];
}

/**
 * Finds one of the app's existing nav entries, so a path is written in one place only.
 *
 * @param key - Entry key.
 * @returns The entry.
 */
function entry(key: NavItem["key"]): NavItem {
  const found = NAV_ITEMS.find((item) => item.key === key);
  if (!found) throw new Error(`no nav item "${key}"`);
  return found;
}

/** The entry for the requests from the workshop's link: it opens the drawer on the orders page, so it has no page of its own and is not part of the old top bar. */
const REQUESTS_ITEM: NavItem = { key: "requests", href: "/orders?requests=1" };

/**
 * The sections of the sidebar. Only pages that exist get an entry: the team is added by the issue that builds it, never as dead links.
 *
 * @param isAdmin - True to add the admin entry to the account section.
 * @returns The sections.
 */
export function workshopSections(isAdmin: boolean): readonly WorkshopSection[] {
  return [
    {
      key: "workshop",
      items: [
        entry("home"),
        entry("orders"),
        REQUESTS_ITEM,
        entry("clients"),
        entry("sizeCharts"),
        entry("stock"),
      ],
    },
    { key: "money", items: [entry("payments"), entry("reports")] },
    { key: "patterns", items: [entry("designs")] },
    { key: "account", items: [entry("profile"), entry("settings"), ...(isAdmin ? [ADMIN_NAV_ITEM] : [])] },
  ];
}

/** Paths (without the language prefix) that are drawn inside the workshop shell. */
export const WORKSHOP_PATHS: readonly string[] = [
  "/home",
  "/orders",
  "/clients",
  "/size-charts",
  "/stock",
  "/payments",
  "/reports",
  "/designs",
  "/profile",
  "/settings",
  "/admin",
  "/dev/workshop",
];

/**
 * Tells whether a page belongs to the workshop area, which draws its own frame.
 *
 * @param pathname - Current path without the language prefix.
 * @returns True for the workshop pages.
 */
export function isWorkshopPath(pathname: string): boolean {
  return WORKSHOP_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
