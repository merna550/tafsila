/** Header card of the client profile: avatar, name, phone, area, "client since", tags and the action buttons. */
import { ActionMenu } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { NewPatternLink } from "@/entities/design";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { ClientProfileView } from "../../model/client-view";

/** Props for {@link ClientProfileHeader}. */
interface ClientProfileHeaderProps {
  /** The client to show. */
  readonly client: ClientProfileView;
  /** "New order for her" and other actions the page fills in. */
  readonly actions?: ReactNode;
  /** The account figures shown under the details. */
  readonly stats?: ReactNode;
  /** Opens the edit dialog. */
  readonly onEdit: () => void;
  /** Opens the delete confirmation. */
  readonly onDelete: () => void;
}

/**
 * Renders the client's details with their actions.
 *
 * @param props - The view, the extra actions and the two handlers.
 * @returns The header card.
 */
export function ClientProfileHeader({
  client,
  actions,
  stats,
  onEdit,
  onDelete,
}: Readonly<ClientProfileHeaderProps>): ReactElement {
  const t = useTranslations("clients.profile");
  const locale = useLocale() as AppLocale;
  return (
    <header className="flex flex-col gap-5 rounded-lg border border-transparent bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden="true"
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary-soft text-2xl font-semibold text-primary sm:size-16 sm:text-3xl"
          >
            {client.initial}
          </span>
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="break-words text-2xl font-semibold text-text sm:text-3xl">{client.name}</h1>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              {client.phone ? <bdi dir="ltr">{client.phone}</bdi> : null}
              {client.area ? <span>{client.area}</span> : null}
              <span>{t("since", { date: client.since })}</span>
            </p>
            {client.tags.length > 0 ? (
              <ul className="flex flex-wrap gap-2" aria-label={t("tags")}>
                {client.tags.map((tag) => (
                  <li key={tag} className="rounded-md bg-surface-hover px-2.5 py-1 text-sm text-muted">
                    {tag}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <NewPatternLink clientId={client.id} variant="secondary" label={t("newPattern")} />
          <ActionMenu
            label={t("more")}
            dir={DIRECTION[locale]}
            items={[
              { key: "edit", label: t("edit"), onSelect: onEdit },
              { key: "delete", label: t("delete"), onSelect: onDelete, tone: "danger" },
            ]}
          />
        </div>
      </div>
      {stats}
    </header>
  );
}
