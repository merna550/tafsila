/** Header card of the client profile: avatar, name, phone, area, "client since", tags and the action buttons. */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { NewPatternLink } from "@/entities/design";
import type { ClientProfileView } from "../../model/client-view";

/** Props for {@link ClientProfileHeader}. */
interface ClientProfileHeaderProps {
  /** The client to show. */
  readonly client: ClientProfileView;
  /** "New order for her" and other actions the page fills in. */
  readonly actions?: ReactNode;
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
  onEdit,
  onDelete,
}: Readonly<ClientProfileHeaderProps>): ReactElement {
  const t = useTranslations("clients.profile");
  return (
    <header className="flex flex-col gap-5 rounded-lg border border-border bg-surface p-5 shadow-card sm:p-6 lg:flex-row lg:items-start lg:justify-between">
      <div className="flex min-w-0 items-start gap-4">
        <span
          aria-hidden="true"
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary-soft text-2xl font-semibold text-primary"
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
        <Button variant="secondary" onClick={onEdit}>
          {t("edit")}
        </Button>
        <Button variant="secondary" className="border-danger text-danger" onClick={onDelete}>
          {t("delete")}
        </Button>
      </div>
    </header>
  );
}
