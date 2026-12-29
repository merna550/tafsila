/** Search box and verified filter of the users list. */
import { Input, SearchIcon, SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DensitySwitch } from "@/shared/data-table";
import type { VerifiedFilter } from "../model/verified-filter";

/** Props for {@link AdminUsersToolbar}. */
interface AdminUsersToolbarProps {
  /** What the admin typed. */
  readonly text: string;
  /** Called with every change of the text. */
  readonly onTextChange: (value: string) => void;
  /** The chosen filter. */
  readonly filter: VerifiedFilter;
  /** Called with the new filter. */
  readonly onFilterChange: (value: VerifiedFilter) => void;
}

/**
 * Renders the labelled search input, the three-way filter and the density switch.
 *
 * @param props - Text, filter and their handlers.
 * @returns The toolbar.
 */
export function AdminUsersToolbar(props: Readonly<AdminUsersToolbarProps>): ReactElement {
  const { text, onTextChange, filter, onFilterChange } = props;
  const t = useTranslations("admin.users");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative min-w-64 max-w-md flex-1">
        <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-5 text-muted" />
        <Input
          type="search"
          aria-label={t("search.label")}
          placeholder={t("search.placeholder")}
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          className="ps-10"
        />
      </div>
      <SegmentedControl
        label={t("filter.label")}
        value={filter}
        onChange={onFilterChange}
        options={[
          { value: "all", label: t("filter.all") },
          { value: "verified", label: t("filter.verified") },
          { value: "unverified", label: t("filter.unverified") },
        ]}
      />
      <div className="ms-auto">
        <DensitySwitch />
      </div>
    </div>
  );
}
