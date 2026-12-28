"use client";
/** The workshop frame: indigo theme scope, dark sidebar with sections, and the account block. */
import { Avatar, AppShell, Logo } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { RequestsNavBadge } from "@/features/incoming-requests";
import { ConnectionBanner } from "@/shared/error-display";
import { Link, LocaleSwitch, usePathname } from "@/shared/i18n";
import { isActive, useBrandOnBody } from "@/shared/layout";
import { workshopSections } from "./nav";
import { sectionOf, useSectionTransitionClass } from "./use-section-transition";

/** Props for {@link WorkshopShell}. */
export interface WorkshopShellProps {
  /** The page. */
  readonly children: ReactNode;
  /** Letter shown in the account avatar (empty shows nothing special). */
  readonly initial: string;
  /** True for admins: adds the admin entry. */
  readonly isAdmin?: boolean;
}

/**
 * The page area: fades in after the visitor switches section, and stays still on first load and inside a section.
 *
 * @param props - The current path and the page.
 * @returns The page in its keyed wrapper.
 */
function SectionContent({
  pathname,
  children,
}: Readonly<{ pathname: string; children: ReactNode }>): ReactElement {
  const transition = useSectionTransitionClass(pathname);
  return (
    <div key={sectionOf(pathname)} data-testid="section-content" className={transition}>
      {children}
    </div>
  );
}

/**
 * Frames a workshop page: `data-brand="workshop"` switches `packages/ui` to the indigo tokens (ADR-407).
 *
 * @param props - The page, the visitor's initial and role.
 * @returns The page inside the sidebar shell.
 */
export function WorkshopShell({
  children,
  initial,
  isAdmin = false,
}: Readonly<WorkshopShellProps>): ReactElement {
  const pathname = usePathname();
  const t = useTranslations("workshopShell");
  const nav = useTranslations("nav");
  const common = useTranslations("common");
  useBrandOnBody();
  return (
    <div data-brand="workshop" data-testid="workshop-shell">
      <AppShell
        variant="sidebar"
        banner={<ConnectionBanner />}
        header={
          <span className="flex items-center gap-2">
            <Logo className="size-9" />
            <strong className="text-xl">{common("appName")}</strong>
          </span>
        }
        navigationLabel={nav("label")}
        navigation={workshopSections(isAdmin).map((section) => (
          <div key={section.key} className="flex gap-1 md:mt-3 md:flex-col md:gap-0.5">
            <p className="hidden px-3 pb-1 text-xs text-background/60 md:block">
              {t(`sections.${section.key}`)}
            </p>
            {section.items.map((item) => {
              const active = isActive(pathname, item.key === "admin" ? "/admin" : item.href);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`press flex min-h-11 items-center whitespace-nowrap rounded-md px-3 text-base font-semibold transition-colors duration-fast ${
                    active ? "bg-surface text-text" : "text-background/85 hover:bg-background/10"
                  }`}
                >
                  {nav(item.key)}
                  {item.key === "orders" ? <RequestsNavBadge /> : null}
                </Link>
              );
            })}
          </div>
        ))}
        footer={
          <div className="flex items-center gap-3 rounded-md bg-background/10 p-3">
            {initial ? <Avatar alt={nav("account")} initials={initial} className="bg-surface" /> : null}
            <span className="flex min-w-0 flex-1 flex-col text-sm">
              <span className="truncate font-semibold">{nav("account")}</span>
              <LocaleSwitch />
            </span>
          </div>
        }
      >
        <SectionContent pathname={pathname}>{children}</SectionContent>
      </AppShell>
    </div>
  );
}
