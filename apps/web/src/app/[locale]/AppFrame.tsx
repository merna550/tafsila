"use client";
/** Client frame of every page: toasts, the top-level error boundary and AppShell with the connection banner. */
import { AppShell, Logo, ToastProvider } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { AppErrorBoundary, ConnectionBanner } from "../../shared/error-display";
import { LocaleSwitch, usePathname } from "../../shared/i18n";
import { isAuthScreenPath } from "../../features/auth";
import { isWorkshopPath } from "../../features/workshop-shell";

/** Props for {@link AppFrame}. */
interface AppFrameProps {
  /** Page to render inside the shell. */
  readonly children: ReactNode;
  /** Text direction of the current language. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Wraps the page content with the shared frame.
 *
 * @param props - The page content and direction.
 * @returns The framed page.
 */
export function AppFrame({ children, dir }: Readonly<AppFrameProps>): ReactElement {
  const errors = useTranslations("errors");
  const common = useTranslations("common");
  const pathname = usePathname();
  // the workshop area and the auth screens draw their own frame (features/workshop-shell, features/auth), so no top bar here
  const ownFrame = isWorkshopPath(pathname) || isAuthScreenPath(pathname);
  return (
    <ToastProvider closeLabel={errors("toastClose")} regionLabel={errors("toastRegion")} dir={dir}>
      {ownFrame ? (
        // outside the shell on purpose: Next's not-found boundary must sit below this one, or notFound() lands here
        <AppErrorBoundary>{children}</AppErrorBoundary>
      ) : (
        <AppShell
          banner={<ConnectionBanner />}
          header={
            <div className="flex w-full items-center justify-between gap-4">
              <span className="flex items-center gap-2">
                <Logo className="size-8" />
                <strong className="font-heading text-lg">{common("appName")}</strong>
              </span>
              <LocaleSwitch />
            </div>
          }
        >
          <AppErrorBoundary>{children}</AppErrorBoundary>
        </AppShell>
      )}
    </ToastProvider>
  );
}
