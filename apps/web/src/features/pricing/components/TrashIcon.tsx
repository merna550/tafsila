/** A small bin icon for removing a cost line (the shared icon set has none yet). */
import type { ReactElement } from "react";

/**
 * Renders the bin, drawn with the current text colour.
 *
 * @returns The icon.
 */
export function TrashIcon(): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}
