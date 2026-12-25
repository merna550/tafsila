/** Centred page title and subtitle above the auth card. */
import type { ReactElement } from "react";

/** Props for {@link AuthHeading}. */
interface AuthHeadingProps {
  /** The screen title (the page's h1). */
  readonly title: string;
  /** One line under the title. */
  readonly subtitle: string;
}

/**
 * Renders the heading block of the sign-in and sign-up screens.
 *
 * @param props - Title and subtitle.
 * @returns The block.
 */
export function AuthHeading({ title, subtitle }: Readonly<AuthHeadingProps>): ReactElement {
  return (
    <div className="flex flex-col gap-2 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-base text-muted">{subtitle}</p>
    </div>
  );
}
