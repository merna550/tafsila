"use client";
/** The /clients screen: heading with count, "new client", debounced name or phone search, the filter chips, the list and the create dialog. */
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type ReactElement } from "react";
import { DataState } from "@/shared/data-state";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { ClientFormDialog } from "./components/ClientFormDialog";
import { ImportClients } from "./ImportClients";
import { ClientsActions } from "./components/ClientsActions";
import { ClientsHeading } from "./components/ClientsHeading";
import { NewClientButton } from "./components/NewClientButton";
import { ClientsToolbar } from "./components/ClientsToolbar";
import { type ClientsChip } from "./components/ClientsFilters";
import { ClientsList } from "./components/ClientsList";
import { useCreateClientDialog } from "./hooks/use-create-client-dialog";
import { useClients } from "./hooks/use-clients";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { toClientRow } from "./model/client-view";

/**
 * Loads the clients and composes the list screen.
 *
 * @returns The screen.
 */
export function ClientsScreen(): ReactElement {
  const t = useTranslations("clients");
  const locale = useLocale() as AppLocale;
  const [text, setText] = useState("");
  const q = useDebouncedValue(text.trim());
  const [filter, setFilter] = useState<ClientsChip>("all");
  const list = useClients(q, undefined, filter === "all" ? undefined : filter);
  const { form, onSubmit, pending, creating, setCreating, openCreate } = useCreateClientDialog();
  const rows = useMemo(
    () => list.clients.map((client) => toClientRow(client, new Date(), locale)),
    [list.clients, locale],
  );
  const isFirstVisit =
    !list.isPending && list.total === 0 && q === "" && text.trim() === "" && filter === "all";
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <ClientsHeading
        total={list.isPending ? null : list.total}
        action={
          <ClientsActions showNew={!isFirstVisit} onNew={openCreate} importButton={<ImportClients />} />
        }
      />
      {isFirstVisit ? null : (
        <ClientsToolbar text={text} onText={setText} filter={filter} onFilter={setFilter} />
      )}
      <DataState
        isPending={list.isPending}
        error={list.error}
        isEmpty={isFirstVisit}
        onRetry={list.refetch}
        emptyTitle={t("empty.title")}
        emptyDescription={t("empty.description")}
        emptyAction={<NewClientButton label={t("empty.action")} onClick={openCreate} />}
      >
        <ClientsList
          rows={rows}
          query={q}
          filter={filter}
          hasMore={list.hasMore}
          isLoadingMore={list.isLoadingMore}
          onLoadMore={list.loadMore}
          onClearSearch={() => {
            setText("");
            setFilter("all");
          }}
        />
      </DataState>
      <ClientFormDialog
        open={creating}
        onOpenChange={setCreating}
        editing={false}
        form={form}
        onSubmit={onSubmit}
        pending={pending}
        dir={DIRECTION[locale]}
      />
    </div>
  );
}
