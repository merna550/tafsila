/** The brand mark of the sidebar (board "Sidebar"): colours are theme variables set inline so the mark never draws empty. */
import type { ReactElement } from "react";

/**
 * Draws the smile mark in the workshop brand colours; decorative (the name is written beside it).
 *
 * @returns The SVG.
 */
export function WorkshopMark(): ReactElement {
  return (
    <svg viewBox="0 0 48 48" className="size-9 shrink-0" aria-hidden="true">
      <rect width="48" height="48" rx="14" style={{ fill: "var(--color-primary)" }} />
      <g fill="none" strokeLinecap="round" style={{ stroke: "var(--color-on-primary)" }}>
        <path d="M11 20 C11 33 18 37 24 37 C31 37 37 32 37 20" strokeWidth="3.4" />
        <path d="M37 20 L39.5 10" strokeWidth="2.2" />
      </g>
      <circle cx="20" cy="13" r="2.6" style={{ fill: "var(--color-saffron)" }} />
      <circle cx="28" cy="13" r="2.6" style={{ fill: "var(--color-saffron)" }} />
    </svg>
  );
}
