/** The top of one admin page: the h1 title, a line under it, actions, and the admin tabs under them. */
import type { ReactElement, ReactNode } from "react";
import { AdminTabs } from "./AdminTabs";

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
 * Renders the title row and the tabs.
 *
 * @param props - Title, description and actions.
 * @returns The header block.
 */
export function AdminSectionHeader({
  title,
  description,
  actions,
}: Readonly<AdminSectionHeaderProps>): ReactElement {
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-3xl font-bold text-text">{title}</h1>
          {description ? <p className="text-base text-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      <AdminTabs />
    </div>
  );
}
