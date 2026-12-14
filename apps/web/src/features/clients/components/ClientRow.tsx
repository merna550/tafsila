/** One row of the clients list (workshop table): initial avatar, name, one meta line, the new-pattern action and a chevron; the name opens the profile. */
import { ChevronEndIcon } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { NewPatternLink } from "@/entities/design";
import { Link } from "@/shared/i18n";
import type { ClientMeta, ClientRowView } from "../model/client-view";

/** Props for {@link ClientRow}. */
interface ClientRowProps {
  /** The row to show. */
  readonly row: ClientRowView;
}

/**
 * Picks the meta text for the three forms (size, custom, none).
 *
 * @param meta - Meta data of the row.
 * @param t - Translator of `clients.meta`.
 * @returns The line.
 */
function metaText(meta: ClientMeta, t: ReturnType<typeof useTranslations>): string {
  if (meta.kind === "size") return t("size", { size: meta.size, when: meta.when });
  if (meta.kind === "custom") return t("custom", { when: meta.when });
  return t("none");
}

/**
 * Renders a client as a link card.
 *
 * @param props - The row view.
 * @returns A list item.
 */
export function ClientRow({ row }: Readonly<ClientRowProps>): ReactElement {
  const t = useTranslations("clients.meta");
  const tNew = useTranslations("clients.newPattern");
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-surface-hover md:flex-nowrap">
      <Link
        href={`/clients/${row.id}`}
        className="flex min-h-14 w-full min-w-0 items-center gap-4 rounded-md focus-visible:outline-2 focus-visible:outline-focus md:w-auto md:flex-1"
      >
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-semibold text-primary"
        >
          {row.initial}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <strong className="truncate text-lg font-semibold text-text">{row.name}</strong>
          <span className="text-sm text-muted">{metaText(row.meta, t)}</span>
        </span>
        <ChevronEndIcon className="size-5 shrink-0 text-muted md:hidden" />
      </Link>
      <NewPatternLink
        clientId={row.id}
        variant="secondary"
        label={tNew("label")}
        className="shrink-0 ms-15 md:ms-0"
      />
    </li>
  );
}
