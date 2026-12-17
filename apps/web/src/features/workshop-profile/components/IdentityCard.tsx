/** The dark identity card of the profile: avatar initial, name, the specialties and area line, badges and the three computed stats. */
import type { WorkshopStats } from "@tafsila/schemas";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { ProfileValues } from "../model/profile-form";

/** Props for {@link IdentityCard}. */
export interface IdentityCardProps {
  /** The values being edited (the card follows what is typed). */
  readonly values: ProfileValues;
  /** The computed stats, or undefined while they load. */
  readonly stats: WorkshopStats | undefined;
}

/**
 * One stat tile of the card.
 *
 * @param props - Label and value.
 * @returns The tile.
 */
function Stat({ label, value }: Readonly<{ label: string; value: string }>): ReactElement {
  return (
    <div className="flex min-w-24 flex-col gap-1 rounded-lg bg-surface/10 px-4 py-3 text-center">
      <dd className="text-2xl font-bold">{value}</dd>
      <dt className="text-sm opacity-80">{label}</dt>
    </div>
  );
}

/**
 * Renders the card and the "computed, not editable" note under it.
 *
 * @param props - Values and stats.
 * @returns The card.
 */
export function IdentityCard({ values, stats }: Readonly<IdentityCardProps>): ReactElement {
  const t = useTranslations("workshopProfile.identity");
  const format = useFormatter();
  /**
   * Formats a count in the page language.
   *
   * @param value - The count
   * @returns The formatted text
   */
  const number = (value: number): string => format.number(value);
  const line = [values.specialties.join(t("separator")), values.area.trim()].filter(Boolean).join(" · ");
  const years = Number.parseInt(values.years, 10);
  const name = values.displayName.trim() || t("noName");
  return (
    <section aria-label={name}>
      <div className="flex flex-col gap-5 rounded-xl bg-text p-6 text-surface md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <span
            role="img"
            aria-label={t("avatarAlt")}
            className="flex size-20 shrink-0 items-center justify-center rounded-full bg-primary text-4xl font-bold text-on-primary"
          >
            {[...name][0]}
          </span>
          <div className="flex flex-col gap-2">
            <h2 className="text-3xl font-bold">{name}</h2>
            {line ? <p className="opacity-90">{line}</p> : null}
            <ul className="flex flex-wrap gap-2 text-sm">
              {years > 0 ? (
                <li className="rounded-md bg-surface/10 px-3 py-1">{t("years", { count: years })}</li>
              ) : null}
              {values.acceptsBulk ? (
                <li className="rounded-md bg-surface/10 px-3 py-1">{t("bulk")}</li>
              ) : null}
            </ul>
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-3" aria-label={t("statsNote")}>
          <Stat label={t("delivered")} value={stats ? number(stats.deliveredPieces) : t("noData")} />
          <Stat
            label={t("onTime")}
            value={
              stats && stats.onTimePercent !== null
                ? t("percent", { value: number(stats.onTimePercent) })
                : t("noData")
            }
          />
          <Stat label={t("clients")} value={stats ? number(stats.clientsCount) : t("noData")} />
        </dl>
      </div>
      <p className="mt-3 text-sm text-muted">{t("statsNote")}</p>
    </section>
  );
}
