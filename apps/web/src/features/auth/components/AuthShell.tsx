"use client";
/** The frame of every public auth screen: top bar with logo and language switch, a centred column, and the terms line. */
import { Logo } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { LocaleSwitch } from "@/shared/i18n";
import { useBrandOnBody } from "@/shared/layout";

/**
 * Frames an auth screen in the workshop theme; the theme is also set on <body> so portals match.
 *
 * @param props - The screen.
 * @param props.children - The heading, card and switch link.
 * @returns The page frame.
 */
export function AuthShell({ children }: Readonly<{ children: ReactNode }>): ReactElement {
  const t = useTranslations("auth");
  const common = useTranslations("common");
  useBrandOnBody();
  return (
    <div
      data-brand="workshop"
      data-testid="auth-shell"
      className="flex min-h-dvh flex-col bg-background text-text"
    >
      <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <span className="flex items-center gap-2.5">
          <Logo className="size-9" />
          <strong className="text-xl">{common("appName")}</strong>
        </span>
        <span className="flex min-h-11 items-center">
          <LocaleSwitch />
        </span>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-10 pt-4 sm:px-6">
        <div className="flex w-full max-w-105 flex-col gap-6">{children}</div>
      </main>
      <footer className="px-4 pb-6 text-center text-sm text-muted sm:px-8">{t("terms")}</footer>
    </div>
  );
}
