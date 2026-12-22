/** The title row of one admin page: an h2 (the page's h1 is the "Admin" heading above the tabs), a line under it and actions. */
import type { ReactElement, ReactNode } from "react";

/** Props for {@link AdminSectionHeader}. */
export interface AdminSectionHeaderProps {
  /** Section title (already translated). */
  readonly title: ReactNode;
  /** Optional line under the title. */
  readonly description?: ReactNode;
  /** Optional actions (buttons) shown at the end of the row. */
  readonly actions?: ReactNode;
}

/**
 * Renders the section title row.
 *
 * @param props - Title, description and actions.
 * @returns The header element.
 */
export function AdminSectionHeader({
  title,
  description,
  actions,
}: Readonly<AdminSectionHeaderProps>): ReactElement {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-xl font-semibold text-text">{title}</h2>
        {description ? <p className="text-base text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
