/** The card a list shows instead of its table when nothing matches: the same toolbar on top, the message under it. */
import { Card } from "@tafsila/ui";
import type { ReactElement, ReactNode } from "react";

/** Props for {@link TableEmptyCard}. */
interface TableEmptyCardProps {
  /** Search and filters, so they stay usable when nobody matches. */
  readonly toolbar?: ReactNode;
  /** The empty or "no results" message. */
  readonly children: ReactNode;
}

/**
 * Renders the toolbar and the message inside one card, like the table card it stands in for.
 *
 * @param props - The toolbar and the message.
 * @returns The card.
 * @example
 * <TableEmptyCard toolbar={toolbar}><EmptyState title="…" /></TableEmptyCard>
 */
export function TableEmptyCard({ toolbar, children }: Readonly<TableEmptyCardProps>): ReactElement {
  return (
    <Card>
      {toolbar}
      {children}
    </Card>
  );
}
