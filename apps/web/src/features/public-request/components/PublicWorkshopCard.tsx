/** The workshop summary at the top of the public page: name, area, short bio, what it makes, price and time range, and its numbers. */
import type { PublicWorkshop } from "@tafsila/schemas";
import { Badge, Card, StatTile } from "@tafsila/ui";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link PublicWorkshopCard}. */
export interface PublicWorkshopCardProps {
  /** The public card read from the API. */
  readonly workshop: PublicWorkshop;
}

/** Piastres in one pound. */
const PIASTRES_PER_POUND = 100;

/** The translator the helpers below call. */
type Translate = ReturnType<typeof useTranslations<"publicRequest.workshop">>;

/**
 * The price range sentence, or null when the workshop gave none.
 *
 * @param workshop - The public card.
 * @param t - Translator.
 * @param number - Number formatter.
 * @returns The sentence or null.
 */
function priceText(workshop: PublicWorkshop, t: Translate, number: (value: number) => string): string | null {
  const { priceMinPiastres: min, priceMaxPiastres: max } = workshop;
  if (min === null || max === null) return null;
  return t("price", { min: number(min / PIASTRES_PER_POUND), max: number(max / PIASTRES_PER_POUND) });
}

/**
 * The lead time sentence, or null when the workshop gave none.
 *
 * @param workshop - The public card.
 * @param t - Translator.
 * @returns The sentence or null.
 */
function leadText(workshop: PublicWorkshop, t: Translate): string | null {
  const { leadDaysMin: min, leadDaysMax: max } = workshop;
  return min === null || max === null ? null : t("lead", { min, max });
}

/**
 * Renders the summary card.
 *
 * @param props - The workshop.
 * @returns The card.
 */
export function PublicWorkshopCard({ workshop }: Readonly<PublicWorkshopCardProps>): ReactElement {
  const t = useTranslations("publicRequest.workshop");
  const format = useFormatter();
  const { stats } = workshop;
  const summary = [priceText(workshop, t, format.number), leadText(workshop, t)].filter(Boolean).join(" · ");
  return (
    <Card>
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text">{workshop.displayName}</h1>
          {workshop.area ? <p className="text-sm text-muted">{workshop.area}</p> : null}
        </div>
        {workshop.bio ? <p className="text-text">{workshop.bio}</p> : null}
        {workshop.specialties.length > 0 ? (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {workshop.specialties.map((item) => (
              <li key={item}>
                <Badge>{item}</Badge>
              </li>
            ))}
          </ul>
        ) : null}
        {summary ? <p className="text-sm text-muted">{summary}</p> : null}
        <dl className="m-0 grid grid-cols-2 gap-3">
          <StatTile label={t("delivered")} value={format.number(stats.deliveredPieces)} />
          <StatTile
            label={t("onTime")}
            value={stats.onTimePercent === null ? "-" : `${format.number(stats.onTimePercent)}%`}
          />
        </dl>
      </div>
    </Card>
  );
}
