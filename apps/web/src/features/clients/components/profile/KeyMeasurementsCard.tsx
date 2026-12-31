/** The overview card of the key measurements of her newest set: dotted rows beside a body outline. */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { Link } from "@/shared/i18n";
import type { ReactElement } from "react";
import type { MeasurementSetView } from "../../model/client-view";
import type { KeyValue } from "../../model/measurement-summary";
import { ProfileCard } from "./ProfileCard";

/** Props for {@link KeyMeasurementsCard}. */
interface KeyMeasurementsCardProps {
  /** The newest set, or undefined when she has none. */
  readonly latest: MeasurementSetView | undefined;
  /** Key values of the newest set. */
  readonly values: readonly KeyValue[];
  /** Client id, for the "new measurements" link. */
  readonly clientId: string;
  /** Switches to the measurements tab. */
  readonly onSeeAll: () => void;
}

/**
 * A plain body outline with the chest, waist and hip lines dashed.
 *
 * @returns The decorative figure.
 */
function BodyOutline(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 90 220"
      className="hidden h-52 w-24 shrink-0 text-muted sm:block"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
    >
      <circle cx="45" cy="16" r="13" />
      <path d="M33 30 L18 48 L12 110 M57 30 L72 48 L78 110 M33 30 L36 100 L30 215 L58 215 L54 100 L57 30" />
      <g className="text-danger" stroke="currentColor" strokeDasharray="3 2">
        <path d="M22 50 H68 M30 90 H60 M30 112 H60" />
      </g>
    </svg>
  );
}

/**
 * Renders the key values, or a short note when she has no sets.
 *
 * @param props - The newest set, its values and the handlers.
 * @returns The card.
 */
export function KeyMeasurementsCard({
  clientId,
  latest,
  values,
  onSeeAll,
}: Readonly<KeyMeasurementsCardProps>): ReactElement {
  const t = useTranslations("clients.profile.keyMeasurements");
  const m = useTranslations("measurements");
  const tSets = useTranslations("clients.sets");
  const newSet = (
    <Link
      href={`/clients/${clientId}/measurements/new`}
      className="text-sm font-semibold text-primary hover:underline"
    >
      {tSets("new")}
    </Link>
  );
  return (
    <ProfileCard title={t("title")} action={newSet}>
      {latest === undefined ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <>
          <div className="flex items-center gap-6">
            <BodyOutline />
            <dl className="flex min-w-0 flex-1 flex-col gap-3">
              {values.map((value) => (
                <div key={value.field} className="flex items-baseline gap-2">
                  <dt className="text-sm text-text">{m(`fields.${value.field}`)}</dt>
                  <span aria-hidden="true" className="min-w-4 flex-1 border-b border-dotted border-line" />
                  <dd className="text-sm font-bold text-text">{m("cm", { value: value.cm })}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="text-sm text-muted">
            {t("last", { when: latest.when, label: latest.label })}{" "}
            <Button variant="text" onClick={onSeeAll}>
              {t("all")}
            </Button>
          </p>
        </>
      )}
    </ProfileCard>
  );
}
