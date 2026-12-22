"use client";
/** The workshop frame: indigo theme scope, dark sidebar with sections, and the account block. */
import { Avatar, AppShell, Logo } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useEffect, type ReactElement, type ReactNode } from "react";
import { RequestsNavBadge } from "@/features/incoming-requests";
import { ConnectionBanner } from "@/shared/error-display";
import { Link, LocaleSwitch, usePathname } from "@/shared/i18n";
import { isActive } from "@/shared/layout";
import { workshopSections } from "./nav";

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
 * Sets the workshop theme scope on <body> while the frame is mounted: dialogs, drawers and menus render in a portal under <body>, outside the frame, and would otherwise be teal.
 */
function useBrandOnBody(): void {
  useEffect(() => {
    document.body.dataset.brand = "workshop";
    return () => {
      delete document.body.dataset.brand;
    };
  }, []);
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
                  className={`flex min-h-11 items-center whitespace-nowrap rounded-md px-3 text-base font-semibold ${
                    active ? "bg-surface text-text" : "text-background/85 hover:bg-background/10"
                  }`}
                >
                  {nav(item.key)}
                  {item.key === "requests" ? <RequestsNavBadge /> : null}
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
        {children}
      </AppShell>
    </div>
  );
}
