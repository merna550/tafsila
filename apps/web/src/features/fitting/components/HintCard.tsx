/** The hint card: her last orders all corrected one measurement the same way, so offer to update her permanent measurement. */
import type { CorrectionHint, MeasurementField } from "@tafsila/schemas";
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { cmText, signedCm } from "../model/fit-draft";

/** Props for {@link HintCard}. */
export interface HintCardProps {
  /** The hint. */
  readonly hint: CorrectionHint;
  /** First name or full name of the client. */
  readonly clientName: string;
  /** True while accepting. */
  readonly pending: boolean;
  /** Called to save the suggested value. */
  readonly onAccept: () => void;
  /** Called to hide the card. */
  readonly onDismiss: () => void;
}

/**
 * Renders the card for one hint; accepting needs a suggested value.
 *
 * @param props - The hint and its handlers.
 * @returns The card.
 */
export function HintCard({
  hint,
  clientName,
  pending,
  onAccept,
  onDismiss,
}: Readonly<HintCardProps>): ReactElement {
  const t = useTranslations("fitting.hint");
  const name = useTranslations("measurements.labels")(hint.measurementKey as MeasurementField);
  const changes = hint.deltasMm.map(signedCm).join(" · ");
  const suggested = hint.suggestedMm === null ? null : cmText(hint.suggestedMm);
  return (
    <section
      aria-label={t("label")}
      className="flex flex-col gap-3 rounded-lg border border-line bg-primary-soft p-5 text-text"
    >
      <h2 className="m-0 text-lg font-bold">
        {t(hint.direction === "smaller" ? "titleSmaller" : "titleLarger", { client: clientName, name })}
      </h2>
      <p className="m-0 text-sm">
        {t("body", { changes, current: hint.currentMm === null ? "–" : cmText(hint.currentMm) })}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={suggested === null || pending} onClick={onAccept}>
          {suggested === null ? t("acceptNoValue") : t("accept", { value: suggested })}
        </Button>
        <Button variant="secondary" onClick={onDismiss}>
          {t("dismiss")}
        </Button>
      </div>
    </section>
  );
}
