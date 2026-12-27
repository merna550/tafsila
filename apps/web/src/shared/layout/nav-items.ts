/** The navigation entries of the signed-in app (the workshop sidebar draws them) and the path check for the current page. */
/** One entry of the navigation. */
export interface NavItem {
  /** Key under `nav` in messages. */
  readonly key:
    | "home"
    | "orders"
    | "requests"
    | "clients"
    | "sizeCharts"
    | "stock"
    | "payments"
    | "reports"
    | "profile"
    | "designs"
    | "settings"
    | "admin";
  /** Path without the language prefix. */
  readonly href: string;
}

/**
 * The entries of the navigation. The credits chip comes with its milestone (M7).
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { key: "home", href: "/home" },
  { key: "orders", href: "/orders" },
  { key: "clients", href: "/clients" },
  { key: "designs", href: "/designs" },
  { key: "sizeCharts", href: "/size-charts" },
  { key: "stock", href: "/stock" },
  { key: "payments", href: "/payments" },
  { key: "reports", href: "/reports" },
  { key: "profile", href: "/profile" },
  { key: "settings", href: "/settings" },
];

/** The admin link, shown to admins only (the pages and the API check the role again). */
export const ADMIN_NAV_ITEM: NavItem = { key: "admin", href: "/admin/users" };

/**
 * Tells whether the current path is the item's page or below it.
 *
 * @param pathname - Current path without the language prefix.
 * @param href - Item path.
 * @returns True when the item is active.
 */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
