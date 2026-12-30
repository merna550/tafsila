/** A boxed message of the import: a warning or a refusal, with a bold first line. */
import type { ReactElement, ReactNode } from "react";

/** Colours of each tone. */
const TONES = {
  warning: "border-warning bg-warning-soft",
  danger: "border-danger bg-danger-soft",
} as const;

/** Props of {@link Notice}. */
interface NoticeProps {
  /** How serious it is. */
  readonly tone: keyof typeof TONES;
  /** The first line. */
  readonly title: string;
  /** The explanation. */
  readonly children?: ReactNode;
  /** Name for the browser tests. */
  readonly testId: string;
}

/**
 * Renders the message; it is announced when it appears.
 *
 * @param props - Tone, title and explanation.
 * @returns The box.
 */
export function Notice({ tone, title, children, testId }: Readonly<NoticeProps>): ReactElement {
  return (
    <div
      role="alert"
      data-testid={testId}
      className={`flex flex-col gap-1 rounded-md border px-3.5 py-2.5 text-base text-text ${TONES[tone]}`}
    >
      <strong className="font-semibold">{title}</strong>
      {children}
    </div>
  );
}
