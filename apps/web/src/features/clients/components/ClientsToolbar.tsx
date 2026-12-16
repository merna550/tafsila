/** The search box and the filter chips above the clients list. */
import type { ReactElement } from "react";
import { ClientSearch } from "./ClientSearch";
import type { ClientsChip } from "../model/client-filter";
import { ClientsFilters } from "./ClientsFilters";

/** Props for {@link ClientsToolbar}. */
interface ClientsToolbarProps {
  /** What the user typed in the search. */
  readonly text: string;
  /** Called with every change of the search. */
  readonly onText: (value: string) => void;
  /** The chosen chip. */
  readonly filter: ClientsChip;
  /** Called with the chosen chip. */
  readonly onFilter: (value: ClientsChip) => void;
}

/**
 * Renders the search and the chips side by side (stacked on narrow screens).
 *
 * @param props - Search text, chip and handlers.
 * @returns The toolbar.
 */
export function ClientsToolbar({
  text,
  onText,
  filter,
  onFilter,
}: Readonly<ClientsToolbarProps>): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ClientSearch value={text} onChange={onText} />
      <ClientsFilters value={filter} onChange={onFilter} />
    </div>
  );
}
