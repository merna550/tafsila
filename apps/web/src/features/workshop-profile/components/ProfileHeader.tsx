/** The header card of the profile view: cover with the tape strip, avatar, name, line, specialties, the two actions and the computed stats strip. */
import type { WorkshopProfile, WorkshopStats } from "@tafsila/schemas";
import { Button, ButtonLink } from "@tafsila/ui";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { formatLead, formatPrice } from "../model/profile-view";

/** Props for {@link ProfileHeader}. */
export interface ProfileHeaderProps {
  readonly profile: WorkshopProfile;
  /** The computed stats, or undefined while they load. */
  readonly stats: WorkshopStats | undefined;
  /** Opens the edit form. */
  readonly onEdit: () => void;
  /** Link of the client-facing page, or null when it is not available (link off). */
  readonly previewHref: string | null;
}

/**
 * One figure of the stats strip.
 *
 * @param props - Label and value.
 * @returns The figure.
 */
function Stat({ label, value }: Readonly<{ label: string; value: string }>): ReactElement {
  return (
    <div className="flex min-w-28 flex-col gap-1">
      <dd className="text-2xl font-bold">{value}</dd>
      <dt className="text-sm text-muted">{label}</dt>
    </div>
  );
}

/**
 * The strip of computed figures (pieces, on time, clients) and the ranges from the profile.
 *
 * @param props - Profile and stats.
 * @returns The strip.
 */
function StatsStrip({
  profile,
  stats,
}: Readonly<Pick<ProfileHeaderProps, "profile" | "stats">>): ReactElement {
  const t = useTranslations("workshopProfile.identity");
  const format = useFormatter();
  const none = t("noData");
  const onTime =
    stats && stats.onTimePercent !== null
      ? t("percent", { value: format.number(stats.onTimePercent) })
      : none;
  return (
    <dl
      aria-label={t("statsNote")}
      className="flex flex-wrap gap-x-10 gap-y-4 border-t border-dashed border-line px-6 py-5"
    >
      <Stat label={t("delivered")} value={stats ? format.number(stats.deliveredPieces) : none} />
      <Stat label={t("onTime")} value={onTime} />
      <Stat label={t("clients")} value={stats ? format.number(stats.clientsCount) : none} />
      <Stat label={t("priceRange")} value={formatPrice(profile, format.number, t("currency")) ?? none} />
      <Stat label={t("leadTime")} value={formatLead(profile, format.number, t("days")) ?? none} />
    </dl>
  );
}

/**
 * The edit button and the preview link (disabled while the request link is off).
 *
 * @param props - The edit handler and the preview link.
 * @returns The buttons.
 */
function Actions({
  onEdit,
  previewHref,
}: Readonly<Pick<ProfileHeaderProps, "onEdit" | "previewHref">>): ReactElement {
  const t = useTranslations("workshopProfile.identity");
  return (
    <div className="flex flex-wrap gap-2 sm:pb-2">
      <Button type="button" onClick={onEdit}>
        {t("edit")}
      </Button>
      {previewHref ? (
        <ButtonLink variant="secondary" href={previewHref} target="_blank" rel="noreferrer">
          {t("preview")}
        </ButtonLink>
      ) : (
        <Button type="button" variant="secondary" disabled title={t("previewOff")}>
          {t("preview")}
        </Button>
      )}
    </div>
  );
}

/**
 * Renders the card.
 *
 * @param props - Profile, stats and the actions.
 * @returns The card.
 */
export function ProfileHeader({
  profile,
  stats,
  onEdit,
  previewHref,
}: Readonly<ProfileHeaderProps>): ReactElement {
  const t = useTranslations("workshopProfile.identity");
  const years = profile.yearsExperience ?? 0;
  const line = [profile.area, years > 0 ? t("years", { count: years }) : null].filter(Boolean).join(" · ");
  return (
    <section
      aria-label={profile.displayName}
      className="overflow-hidden rounded-lg border border-line bg-surface shadow-card"
    >
      <div className="relative h-28 profile-cover bg-text sm:h-36">
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-3 profile-tape bg-saffron" />
      </div>
      <div className="flex flex-col gap-4 px-6 pb-5">
        <div className="relative -mt-10 flex flex-wrap items-end justify-between gap-4 sm:-mt-14">
          <span
            role="img"
            aria-label={t("avatarAlt")}
            className="flex size-20 shrink-0 items-center justify-center rounded-lg border-4 border-surface bg-primary font-heading text-2xl font-bold text-on-primary sm:size-28"
          >
            {[...profile.displayName][0]}
          </span>
          <Actions onEdit={onEdit} previewHref={previewHref} />
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-bold">{profile.displayName}</h2>
          {line ? <p className="text-muted">{line}</p> : null}
          {profile.specialties.length > 0 ? (
            <ul className="flex flex-wrap gap-2 text-sm">
              {profile.specialties.map((name) => (
                <li key={name} className="rounded-full border border-line px-3 py-1">
                  {name}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
      <StatsStrip profile={profile} stats={stats} />
    </section>
  );
}
