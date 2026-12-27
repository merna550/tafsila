/** The three ways to start a pattern on /designs/new: from a photo, from a basic block, or by copying one of the user's own. */
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { Link } from "@/shared/i18n";

/** Props for {@link StartCard}. */
interface StartCardProps {
  /** Card title. */
  readonly title: string;
  /** One-line explanation. */
  readonly text: string;
  /** Bottom line: the action text, or the "soon" note of a disabled card. */
  readonly footer: ReactNode;
  /** Where the card leads; omit for a disabled card. */
  readonly href?: string;
  /** True for the recommended start. */
  readonly highlighted?: boolean;
}

/**
 * Renders one start card: a link, or a disabled block when it has no address.
 *
 * @param props - Texts, address and emphasis.
 * @returns The card.
 */
function StartCard({
  title,
  text,
  footer,
  href,
  highlighted = false,
}: Readonly<StartCardProps>): ReactElement {
  const base = "flex min-h-44 flex-col gap-2 rounded-lg border p-5";
  const body = (
    <>
      <strong className="text-lg font-semibold text-text">{title}</strong>
      <span className="text-base text-muted">{text}</span>
      <span className="mt-auto pt-2 text-base font-semibold text-primary">{footer}</span>
    </>
  );
  if (href === undefined) {
    return (
      <li className={`${base} border-line bg-background opacity-70`} aria-disabled="true">
        {body}
      </li>
    );
  }
  return (
    <li className="contents">
      <Link
        href={href}
        className={`${base} lift press focus-visible:outline-2 focus-visible:outline-focus ${
          highlighted
            ? "border-primary bg-surface-hover"
            : "border-transparent bg-surface shadow-card hover:bg-surface-hover"
        }`}
      >
        {body}
      </Link>
    </li>
  );
}

/**
 * Renders the three start cards.
 *
 * @returns The list of cards.
 */
export function StartCards(): ReactElement {
  const t = useTranslations("designPicker.start");
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      <StartCard
        highlighted
        href="/designs/new/photos"
        title={t("photo.title")}
        text={t("photo.text")}
        footer={t("photo.action")}
      />
      <StartCard
        href="#garment-type"
        title={t("block.title")}
        text={t("block.text")}
        footer={t("block.action")}
      />
      <StartCard title={t("copy.title")} text={t("copy.text")} footer={t("soon")} />
    </ul>
  );
}
