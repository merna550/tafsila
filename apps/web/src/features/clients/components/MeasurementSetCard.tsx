/** A measurement set of a client: the newest one is expanded with six key values, older ones are link rows. */
import { Badge, ChevronEndIcon } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { Link } from "@/shared/i18n";
import type { MeasurementSetView } from "../model/client-view";
import type { KeyValue } from "../model/measurement-summary";
import { MeasurementSetProvider } from "./measurement-set-context";

/** Props for {@link MeasurementSetCard}. */
interface MeasurementSetCardProps {
  /** Client the set belongs to (for the link). */
  readonly clientId: string;
  /** The set. */
  readonly set: MeasurementSetView;
  /** Key values; present only for the expanded (newest) card. */
  readonly values?: readonly KeyValue[];
  /** Action of the card (for example "generate a pattern"); it reads its set from the card's context. */
  readonly action?: ReactNode;
}

/** Props of the two card shapes. */
interface CardShapeProps {
  /** Link target of the set. */
  readonly href: string;
  /** The set. */
  readonly set: MeasurementSetView;
  /** "Based on size M" or "Custom". */
  readonly description: string;
  /** The action slot inside its context provider, or null. */
  readonly slot: ReactNode;
}

/**
 * The compact row of an older set: one link, with the action beside it (never inside it).
 *
 * @param props - Component props.
 * @returns A list item.
 */
function SetRow({ href, set, description, slot }: Readonly<CardShapeProps>): ReactElement {
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-lg bg-surface shadow-card">
      <Link
        href={href}
        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-lg p-4 hover:bg-surface-hover"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <strong className="text-base font-semibold text-text">{set.label}</strong>
          <span className="text-sm text-muted">
            {description} · {set.when}
          </span>
        </span>
        <ChevronEndIcon className="size-5 shrink-0 text-muted" />
      </Link>
      {slot === null ? null : <div className="px-4 pb-3 sm:pb-0">{slot}</div>}
    </li>
  );
}

/**
 * Renders one set. With `values` it is the expanded "latest" card, otherwise a compact link row.
 *
 * @param props - Client id, set view, optional values and action.
 * @returns A list item.
 */
export function MeasurementSetCard({
  clientId,
  set,
  values,
  action,
}: Readonly<MeasurementSetCardProps>): ReactElement {
  const t = useTranslations("clients.sets");
  const m = useTranslations("measurements");
  const description = set.sizeLabel === null ? t("custom") : t("basedOn", { size: set.sizeLabel });
  const href = `/clients/${clientId}/measurements/${set.id}`;
  const slot =
    action === undefined ? null : <MeasurementSetProvider set={set}>{action}</MeasurementSetProvider>;
  if (!values) return <SetRow href={href} set={set} description={description} slot={slot} />;
  return (
    <li className="flex flex-col gap-4 rounded-lg bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-lg font-semibold text-text">
            {set.label} <Badge tone="info">{t("latest")}</Badge>
          </p>
          <p className="text-sm text-muted">
            {description} · {set.when}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {slot}
          <Link
            href={href}
            className="inline-flex min-h-11 items-center rounded-md px-5 text-base font-semibold bg-primary-soft text-primary-hover hover:bg-surface-hover"
          >
            {t("view")}
          </Link>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {values.map((value) => (
          <div key={value.field} className="rounded-md bg-background p-3">
            <dt className="text-sm text-muted">{m(`fields.${value.field}`)}</dt>
            <dd className="text-lg font-semibold text-text">{m("cm", { value: value.cm })}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
