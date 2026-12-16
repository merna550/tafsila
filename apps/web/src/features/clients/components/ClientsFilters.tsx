/** The filter chips of the clients list: all, has an open order, owes money, old measurements. */
import { SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { ClientsFilter } from "../hooks/use-clients";

/** One chip value: the API filter or "all". */
export type ClientsChip = NonNullable<ClientsFilter> | "all";

/** Props for {@link ClientsFilters}. */
interface ClientsFiltersProps {
  /** The chosen chip. */
  readonly value: ClientsChip;
  /** Called with the chosen chip. */
  readonly onChange: (value: ClientsChip) => void;
}

/**
 * Renders the chips.
 *
 * @param props - Value and change handler.
 * @returns The chip group.
 */
export function ClientsFilters({ value, onChange }: Readonly<ClientsFiltersProps>): ReactElement {
  const t = useTranslations("clients.filters");
  return (
    <SegmentedControl
      label={t("label")}
      value={value}
      onChange={onChange}
      options={[
        { value: "all", label: t("all") },
        { value: "open", label: t("open") },
        { value: "owes", label: t("owes") },
        { value: "old_measurements", label: t("old_measurements") },
      ]}
    />
  );
}
