/** Search box and status filter above the fabric catalogue table. */
import { Input, SearchIcon, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** The status choices of the filter. */
export type FabricStatusFilter = "all" | "draft" | "reviewed";

/** Props for {@link FabricsToolbar}. */
interface FabricsToolbarProps {
  /** What the admin typed. */
  readonly text: string;
  /** Called with every change of the text. */
  readonly onTextChange: (value: string) => void;
  /** The chosen status. */
  readonly status: FabricStatusFilter;
  /** Called with the new status. */
  readonly onStatusChange: (value: FabricStatusFilter) => void;
}

/**
 * Renders the labelled search input and the status select.
 *
 * @param props - Text, status and their handlers.
 * @returns The toolbar.
 */
export function FabricsToolbar(props: Readonly<FabricsToolbarProps>): ReactElement {
  const { text, onTextChange, status, onStatusChange } = props;
  const t = useTranslations("admin.fabrics");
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
      <Select
        aria-label={t("filter.label")}
        value={status}
        onValueChange={(value) => onStatusChange(value as FabricStatusFilter)}
        className="w-44"
        options={[
          { value: "all", label: t("filter.all") },
          { value: "draft", label: t("filter.draft") },
          { value: "reviewed", label: t("filter.reviewed") },
        ]}
      />
    </div>
  );
}
