/** The overview card of the key measurements of her newest set, with a link to all her sets. */
import { Card } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { MeasurementSetView } from "../../model/client-view";
import type { KeyValue } from "../../model/measurement-summary";

/** Props for {@link KeyMeasurementsCard}. */
interface KeyMeasurementsCardProps {
  /** The newest set, or undefined when she has none. */
  readonly latest: MeasurementSetView | undefined;
  /** Key values of the newest set. */
  readonly values: readonly KeyValue[];
  /** How many sets she has. */
  readonly total: number;
  /** Switches to the measurements tab. */
  readonly onSeeAll: () => void;
}

/**
 * Renders the key values, or a short note when she has no sets.
 *
 * @param props - The newest set, its values, the count and the link handler.
 * @returns The card.
 */
export function KeyMeasurementsCard({
  latest,
  values,
  total,
  onSeeAll,
}: Readonly<KeyMeasurementsCardProps>): ReactElement {
  const t = useTranslations("clients.profile.keyMeasurements");
  const m = useTranslations("measurements");
  return (
    <Card title={t("title")}>
      {latest === undefined ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">{t("last", { when: latest.when, label: latest.label })}</p>
            <button type="button" onClick={onSeeAll} className="text-sm font-semibold text-primary underline">
              {t("all", { count: total })}
            </button>
          </div>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {values.map((value) => (
              <div key={value.field} className="rounded-md bg-background p-3">
                <dt className="text-sm text-muted">{m(`fields.${value.field}`)}</dt>
                <dd className="text-lg font-semibold text-text">{m("cm", { value: value.cm })}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Card>
  );
}
