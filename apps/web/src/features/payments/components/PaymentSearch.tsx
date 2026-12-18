/** The search box over the payments tables (client, order title or number). */
import { Input, SearchIcon } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link PaymentSearch}. */
interface PaymentSearchProps {
  /** What was typed. */
  readonly value: string;
  /** Called with every change. */
  readonly onChange: (text: string) => void;
}

/**
 * Renders the search field with its icon.
 *
 * @param props - The text and the change handler.
 * @returns The field.
 */
export function PaymentSearch({ value, onChange }: Readonly<PaymentSearchProps>): ReactElement {
  const t = useTranslations("payments");
  return (
    <div className="relative min-w-60 max-w-md flex-1">
      <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-5 text-muted" />
      <Input
        type="search"
        aria-label={t("search")}
        placeholder={t("search")}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="ps-10"
      />
    </div>
  );
}
