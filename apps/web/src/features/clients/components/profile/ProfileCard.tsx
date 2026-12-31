/** A profile card whose header row holds a title and one action at the other end. */
import type { ReactElement, ReactNode } from "react";

/** Props for {@link ProfileCard}. */
interface ProfileCardProps {
  /** Heading (already translated). */
  readonly title: string;
  /** The link or button at the end of the header row. */
  readonly action?: ReactNode;
  /** Card content. */
  readonly children: ReactNode;
}

/**
 * Renders the soft surface with a title row and the content.
 *
 * @param props - Title, action and content.
 * @returns The card.
 */
export function ProfileCard({ title, action, children }: Readonly<ProfileCardProps>): ReactElement {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-transparent bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-text">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}
