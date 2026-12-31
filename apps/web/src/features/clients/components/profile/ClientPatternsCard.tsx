/** The overview card "Designs": her latest designs, each with an "open" link, and the "new pattern for her" button. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { NewPatternLink, type DesignRow } from "@/entities/design";
import { Link } from "@/shared/i18n";
import { ProfileCard } from "./ProfileCard";

/** Props for {@link ClientPatternsCard}. */
interface ClientPatternsCardProps {
  /** Client id. */
  readonly clientId: string;
  /** Her latest designs to list. */
  readonly designs: readonly DesignRow[];
}

/**
 * Renders the card; with no designs it shows a short note under the button.
 *
 * @param props - Client id and her latest designs.
 * @returns The card.
 */
export function ClientPatternsCard({ clientId, designs }: Readonly<ClientPatternsCardProps>): ReactElement {
  const t = useTranslations("clients.profile.patternsCard");
  return (
    <ProfileCard
      title={t("title")}
      action={<NewPatternLink clientId={clientId} variant="secondary" label={t("new")} />}
    >
      {designs.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {designs.map((design) => (
            <li key={design.id} className="flex items-center justify-between gap-3 py-3">
              <span className="flex min-w-0 flex-col gap-0.5">
                <strong className="truncate text-sm font-semibold text-text">{design.title}</strong>
                <span className="text-xs text-muted">{design.updated}</span>
              </span>
              <Link
                href={`/designs/${design.id}`}
                className="shrink-0 text-sm font-semibold text-primary hover:underline"
              >
                {t("open")}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ProfileCard>
  );
}
