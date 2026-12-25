/** The white card that holds the form of one auth screen. */
import type { ReactElement, ReactNode } from "react";

/**
 * Wraps a form in the auth card.
 *
 * @param props - The card content.
 * @param props.children - Google button, divider and form.
 * @returns The card.
 */
export function AuthCard({ children }: Readonly<{ children: ReactNode }>): ReactElement {
  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-7 shadow-card">
      {children}
    </section>
  );
}
