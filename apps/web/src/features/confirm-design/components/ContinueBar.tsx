/** The bar under the cards: how many features are left to check, and the continue button (FR-DES-04). */
import { BUTTON_VARIANT_CLASSES, Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/** Props for {@link ContinueBar}. */
interface ContinueBarProps {
  /** Features still waiting for the user. */
  readonly remaining: number;
  /** True while the draft is being handed over. */
  readonly busy: boolean;
  /** Goes on to the pattern. */
  readonly onContinue: () => void;
}

/**
 * Renders the status text and the button; the button stays off until nothing is left.
 *
 * @param props - The count and the handler.
 * @returns The bar.
 */
export function ContinueBar({ remaining, busy, onContinue }: Readonly<ContinueBarProps>): ReactElement {
  const t = useTranslations("confirmDesign.continue");
  const another = useTranslations("confirmDesign");
  const ready = remaining === 0;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <p role="status" className={`m-0 font-semibold ${ready ? "text-success" : "text-danger"}`}>
        {ready ? t("allDone") : t("left", { count: remaining })}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button className="grow" disabled={!ready || busy} onClick={onContinue}>
          {t("action")}
        </Button>
        <Link
          href="/designs/new/photos"
          className={`inline-flex min-h-11 items-center justify-center rounded-md px-5 text-base font-semibold focus-visible:outline-2 focus-visible:outline-focus ${BUTTON_VARIANT_CLASSES.secondary}`}
        >
          {another("another")}
        </Link>
      </div>
    </div>
  );
}
