/** Layout pieces of the settings screen: a section (heading and description at the start, a card of rows beside it) and a row (label and hint, with the control at the end). */
import type { ReactElement, ReactNode } from "react";

/** Props for {@link SettingsSection}. */
interface SettingsSectionProps {
  /** Id of the heading, which names the section for screen readers. */
  readonly id: string;
  /** Section title (already translated). */
  readonly title: string;
  /** One line under the title (already translated). */
  readonly description: string;
  /** The rows. */
  readonly children: ReactNode;
}

/**
 * A section of the settings screen.
 *
 * @param props - Heading texts and the rows.
 * @returns The section.
 */
export function SettingsSection({
  id,
  title,
  description,
  children,
}: Readonly<SettingsSectionProps>): ReactElement {
  return (
    <section aria-labelledby={id} className="grid items-start gap-3 md:grid-cols-4 md:gap-8">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-xl font-semibold text-text">
          {title}
        </h2>
        <p className="text-sm text-muted">{description}</p>
      </div>
      <div className="flex min-w-0 flex-col divide-y divide-line rounded-lg border border-transparent bg-surface px-5 shadow-card md:col-span-3">
        {children}
      </div>
    </section>
  );
}

/** Props for {@link SettingsRow}. */
interface SettingsRowProps {
  /** Row title (already translated). */
  readonly title: ReactNode;
  /** Optional line under the title. */
  readonly hint?: ReactNode;
  /** The control at the end of the row. */
  readonly children: ReactNode;
  /** Id of the title element, so a control can point at it. */
  readonly titleId?: string;
  /** Extra classes for the title (for example the danger colour). */
  readonly titleClassName?: string;
}

/**
 * One row: title and hint at the start, the control at the end; the control wraps below on a narrow screen.
 *
 * @param props - Texts and the control.
 * @returns The row.
 */
export function SettingsRow({
  title,
  hint,
  children,
  titleId,
  titleClassName,
}: Readonly<SettingsRowProps>): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span id={titleId} className={`text-base font-semibold ${titleClassName ?? "text-text"}`}>
          {title}
        </span>
        {hint ? <span className="text-sm text-muted">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}
