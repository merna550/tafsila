/** ButtonLink: a link that looks like a `Button`; same variants and sizes, so buttons and links never drift. */
import { Slot } from "@radix-ui/react-slot";
import type { AnchorHTMLAttributes, ReactElement } from "react";
import { BUTTON_BASE_CLASSES, BUTTON_VARIANT_CLASSES, type ButtonVariant } from "./button";
import { FOCUS_RING, cx } from "./styles";

/** Props for {@link ButtonLink}: native anchor props plus a variant (no `danger`, which is only for confirming buttons). */
export interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** Visual style; defaults to "primary". */
  readonly variant?: Exclude<ButtonVariant, "danger">;
  /** When true, the single child element (e.g. a next-intl `Link`) receives the styles instead of rendering an `<a>`. */
  readonly asChild?: boolean;
}

/**
 * Renders a navigation link styled as a button.
 *
 * @param props - Anchor props plus `variant` and `asChild`.
 * @returns The link element.
 * @example
 * <ButtonLink asChild variant="secondary"><Link href="/designs">{t("open")}</Link></ButtonLink>
 */
export function ButtonLink({
  variant = "primary",
  asChild = false,
  className,
  ...rest
}: Readonly<ButtonLinkProps>): ReactElement {
  const Component = asChild ? Slot : "a";
  const classes = cx(BUTTON_BASE_CLASSES, FOCUS_RING, BUTTON_VARIANT_CLASSES[variant], className);
  return <Component className={classes} {...rest} />;
}
