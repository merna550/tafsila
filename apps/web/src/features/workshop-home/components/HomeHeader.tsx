"use client";
/** Top of the home: today's date, the greeting, the search (opens the orders list with the text) and the "new order" button. */
import { Input, SearchIcon } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement, type SubmitEvent } from "react";
import { NewOrderAction } from "@/features/orders";
import type { DateLocale } from "@/shared/format";
import { useRouter } from "@/shared/i18n";
import { formatToday, greetingFor } from "../model/home-view";

/** Props for {@link HomeHeader}. */
interface HomeHeaderProps {
  /** The current time (passed in so the screen is testable). */
  readonly now: Date;
}

/**
 * Renders the date, the greeting, the search box and the new-order button.
 *
 * @param props - The current time.
 * @returns The header.
 */
export function HomeHeader({ now }: Readonly<HomeHeaderProps>): ReactElement {
  const t = useTranslations("workshopHome");
  const locale = useLocale() as DateLocale;
  const router = useRouter();
  const [text, setText] = useState("");
  /**
   * Opens the orders list filtered by the typed text.
   *
   * @param event - The form submit.
   */
  const search = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const q = text.trim();
    router.push(q === "" ? "/orders?view=list" : `/orders?view=list&q=${encodeURIComponent(q)}`);
  };
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-text" suppressHydrationWarning>
          {t(`greeting.${greetingFor(now.getHours())}`)}
        </h1>
        <p className="text-sm text-muted" data-testid="home-date" suppressHydrationWarning>
          {formatToday(now, locale)}
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <form role="search" onSubmit={search} className="relative sm:w-96">
          <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-5 text-muted" />
          <Input
            type="search"
            aria-label={t("search")}
            placeholder={t("search")}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="border-line ps-10"
          />
        </form>
        <NewOrderAction />
      </div>
    </header>
  );
}
