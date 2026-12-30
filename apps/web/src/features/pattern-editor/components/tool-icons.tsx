/** Icons of the toolbar, drawn as on the approved board; decorative, the button carries the name. */
import type { ReactElement, ReactNode } from "react";
import type { ToolKey } from "../model/tools";

/** The shapes of each icon on a 24 px square. */
const SHAPES: Readonly<Record<ToolKey, ReactNode>> = {
  select: <path d="M5 3l12 8-5 1.5L9.5 18z" />,
  nodes: (
    <>
      <path d="M4 18 10 6l6 12" />
      <path d="M2.5 16.5h3v3h-3zM8.5 4.5h3v3h-3zM14.5 16.5h3v3h-3z" fill="currentColor" />
    </>
  ),
  rotate: <path d="M19 12a7 7 0 1 1-2-5M19 4v4h-4" />,
  polygon: <path d="M4 17 7 5l10 3 3 9z" />,
  rectangle: <path d="M4 6h16v12H4z" />,
  circle: <circle cx="12" cy="12" r="7" />,
  curve: (
    <>
      <path d="M3 17c4 0 5-10 9-10s5 6 8 6" />
      <circle cx="12" cy="7" r="1.6" fill="currentColor" />
    </>
  ),
  line: (
    <>
      <path d="M4 18 20 6" />
      <circle cx="4" cy="18" r="1.5" fill="currentColor" />
      <circle cx="20" cy="6" r="1.5" fill="currentColor" />
    </>
  ),
  dart: <path d="M5 6h14M8 6l4 12 4-12" />,
  allowance: (
    <>
      <path d="M4 4h16v16H4z" />
      <path d="M8 8h8v8H8z" strokeDasharray="2 2" />
    </>
  ),
  notch: <path d="M12 4v7M7 11h10l-5 8z" />,
  grain: <path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4" />,
  mirror: <path d="M12 3v18M4 7l6 5-6 5zM20 7l-6 5 6 5z" />,
  text: <path d="M6 6h12M12 6v13M9 19h6" />,
  measure: <path d="M4 9v6M20 9v6M4 12h16M7 10l-3 2 3 2M17 10l3 2-3 2" />,
};

/**
 * Draws the icon of a tool.
 *
 * @param props - Component props.
 * @param props.name - The tool.
 * @returns A decorative SVG in the text colour.
 */
export function ToolIcon({ name }: Readonly<{ name: ToolKey }>): ReactElement {
  return <EditorIcon>{SHAPES[name]}</EditorIcon>;
}

/**
 * The frame every icon of the editor shares: 20 px, thin round lines.
 *
 * @param props - Component props.
 * @param props.children - The shapes on a 24 px square.
 * @returns A decorative SVG.
 */
export function EditorIcon({ children }: Readonly<{ children: ReactNode }>): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-5 shrink-0"
    >
      {children}
    </svg>
  );
}

/**
 * Three sheets above each other: the pieces and layers.
 *
 * @returns A decorative SVG.
 */
export function LayersIcon(): ReactElement {
  return (
    <EditorIcon>
      <path d="M12 4 3 9l9 5 9-5zM3 14l9 5 9-5" />
    </EditorIcon>
  );
}

/**
 * An eye, crossed out for something hidden.
 *
 * @param props - Component props.
 * @param props.isHidden - Whether it is hidden.
 * @returns A decorative SVG.
 */
export function EyeIcon({ isHidden }: Readonly<{ isHidden: boolean }>): ReactElement {
  return (
    <EditorIcon>
      <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" />
      <circle cx="12" cy="12" r="2.5" />
      {isHidden ? <path d="M4 20 20 4" /> : null}
    </EditorIcon>
  );
}

/**
 * A lock, open or closed.
 *
 * @param props - Component props.
 * @param props.isLocked - Whether it is closed.
 * @returns A decorative SVG.
 */
export function LockIcon({ isLocked }: Readonly<{ isLocked: boolean }>): ReactElement {
  return (
    <EditorIcon>
      <path d="M5 11h14v9H5z" />
      <path d={isLocked ? "M8 11V8a4 4 0 0 1 8 0v3" : "M8 11V7a4 4 0 0 1 7.5-2"} />
    </EditorIcon>
  );
}

/**
 * An exclamation mark.
 *
 * @param props - Component props.
 * @param props.className - Its size and colour.
 * @returns A decorative SVG.
 */
export function AlertMark({ className }: Readonly<{ className: string }>): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d="M8 3v6M8 12v.5" />
    </svg>
  );
}

/** Colours of the circle of {@link MarkedTitle}. */
const MARK_TONES = { warning: "bg-warning-soft text-warning", danger: "bg-danger-soft text-danger" } as const;

/**
 * The title of a question with an exclamation mark in a circle before it.
 *
 * @param props - Component props.
 * @param props.tone - How bad it is.
 * @param props.children - The title.
 * @returns The title.
 */
export function MarkedTitle({
  tone,
  children,
}: Readonly<{ tone: keyof typeof MARK_TONES; children: ReactNode }>): ReactElement {
  return (
    <span className="flex items-center gap-3">
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${MARK_TONES[tone]}`}>
        <AlertMark className="size-6" />
      </span>
      {children}
    </span>
  );
}
