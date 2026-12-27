/** AppShell: the page frame (banner slot, header, navigation, content), mobile first; `variant="sidebar"` is the workshop frame. */
import type { ReactElement, ReactNode } from "react";
import { cx } from "./styles";

/** Props for {@link AppShell}. */
export interface AppShellProps {
  /** Slot at the very top, for example the connection banner; nothing renders when omitted. */
  readonly banner?: ReactNode;
  /** Header content (brand, account menu). */
  readonly header: ReactNode;
  /** Navigation links; a scrolling strip on mobile and a side column on desktop. */
  readonly navigation?: ReactNode;
  /** Accessible name of the navigation (already translated). Required with `navigation`. */
  readonly navigationLabel?: string;
  /** Page content. */
  readonly children: ReactNode;
  /** Extra classes for the content area. */
  readonly className?: string;
  /**
   * `top` (default): header bar on top, navigation beside or above the content.
   * `sidebar`: a dark full-height column holding the header (brand), the navigation and the footer; on mobile it is a bar on top.
   */
  readonly variant?: "top" | "sidebar";
  /** Sidebar variant only: the account block at the bottom of the column. */
  readonly footer?: ReactNode;
}

/**
 * Lays out the app: banner on top, then header, then navigation beside (desktop) or above (mobile) the content.
 *
 * @param props - Slots for banner, header, navigation and content.
 * @returns The shell element.
 * @example
 * <AppShell banner={<ConnectionBanner />} header={<Brand />} navigation={<NavLinks />} navigationLabel={t("nav.main")}>{page}</AppShell>
 */
export function AppShell(props: Readonly<AppShellProps>): ReactElement {
  return props.variant === "sidebar" ? <SidebarShell {...props} /> : <TopShell {...props} />;
}

/**
 * The default frame: header bar on top, navigation beside (desktop) or above (mobile) the content.
 *
 * @param props - Same as {@link AppShell}.
 * @returns The shell element.
 */
function TopShell({
  banner,
  header,
  navigation,
  navigationLabel,
  children,
  className,
}: Readonly<AppShellProps>): ReactElement {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-text">
      {banner ? <div data-slot="banner">{banner}</div> : null}
      <header className="sticky top-0 z-sticky flex min-h-14 items-center gap-3 border-b border-line bg-surface px-4 shadow-card">
        {header}
      </header>
      <div className="flex min-w-0 flex-1 flex-col md:flex-row">
        {navigation ? (
          <nav
            aria-label={navigationLabel}
            className="flex gap-1 overflow-x-auto border-b border-line bg-surface p-2 md:w-56 md:shrink-0 md:flex-col md:border-b-0 md:border-e"
          >
            {navigation}
          </nav>
        ) : null}
        <main className={cx("min-w-0 flex-1 p-4 md:p-6", className)}>{children}</main>
      </div>
    </div>
  );
}

/**
 * The workshop frame: a dark column with the brand, the navigation and the account block (a bar on top on mobile), then the content.
 *
 * @param props - Same as {@link AppShell}.
 * @returns The shell element.
 */
function SidebarShell({
  banner,
  header,
  navigation,
  navigationLabel,
  footer,
  children,
  className,
}: Readonly<AppShellProps>): ReactElement {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-text">
      {banner ? <div data-slot="banner">{banner}</div> : null}
      <div className="flex min-w-0 flex-1 flex-col md:flex-row">
        <aside className="print:hidden flex flex-col bg-text text-background md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0 md:overflow-y-auto">
          <div className="flex min-h-14 items-center gap-3 px-4 md:px-6 md:pt-6">{header}</div>
          {navigation ? (
            <nav
              aria-label={navigationLabel}
              className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-1 md:flex-col md:gap-0.5 md:px-4 md:pt-4"
            >
              {navigation}
            </nav>
          ) : null}
          {footer ? <div className="p-3 md:p-4">{footer}</div> : null}
        </aside>
        <main className={cx("min-w-0 flex-1 p-4 md:p-8 print:p-0", className)}>{children}</main>
      </div>
    </div>
  );
}
