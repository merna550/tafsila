"use client";
/** The /clients/[id] screen: breadcrumb, header card with actions, and the five tabs. */
import { Breadcrumb } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { notFound } from "next/navigation";
import { useMemo, useState, type ReactElement } from "react";
import { ApiError } from "@/shared/api";
import { DataState } from "@/shared/data-state";
import { DIRECTION, Link, useRouter, type AppLocale } from "@/shared/i18n";
import type { Client } from "@tafsila/schemas";
import { toDesignRow, useDesigns } from "@/entities/design";
import { ClientFormDialog } from "./components/ClientFormDialog";
import { ClientProfileHeader } from "./components/profile/ClientProfileHeader";
import { ClientProfileTabs } from "./components/profile/ClientProfileTabs";
import type { ClientProfileSlots } from "./components/profile/profile-slots";
import { DeleteClientDialog } from "./components/DeleteClientDialog";
import { useClient } from "./hooks/use-client";
import { useClientForm } from "./hooks/use-client-form";
import { useClientMeasurementSets } from "./hooks/use-client-measurement-sets";
import { useDeleteClientAction } from "./hooks/use-delete-client-action";
import { toClientProfileView, toMeasurementSetView } from "./model/client-view";
import { toKeyValues } from "./model/measurement-summary";

/** Props for {@link ClientProfileScreen}. */
interface ClientProfileScreenProps {
  /** Client id from the URL. */
  readonly id: string;
  /** The order parts (new order, account, latest orders, orders and payments tabs) the page composes from the orders feature, which this feature must not import. */
  readonly slots: ClientProfileSlots;
}

/** Props for the inner content, which exists once the client has loaded. */
interface ContentProps {
  /** The loaded client. */
  readonly client: Client;
  /** The order parts and the extra actions of the page. */
  readonly slots: ClientProfileSlots;
}

/**
 * Shows the path "My clients / name".
 *
 * @param props - The client's name.
 * @param props.name - Name of the current client.
 * @returns The breadcrumb.
 */
function ClientBreadcrumb({ name }: Readonly<{ name: string }>): ReactElement {
  const t = useTranslations("clients.profile");
  const list = useTranslations("clients");
  const link = (
    <Link href="/clients" className="font-semibold text-primary underline">
      {list("title")}
    </Link>
  );
  return (
    <Breadcrumb
      label={t("breadcrumb")}
      items={[
        { key: "clients", content: link },
        { key: "client", content: name },
      ]}
    />
  );
}

/** Latest designs loaded for a profile. */
const PROFILE_DESIGNS_LIMIT = 5;

/**
 * Loads her sets and designs and draws the tabs with them.
 *
 * @param props - The client, her order slots and the page direction.
 * @returns The tabs, or the loading or error state.
 */
function ClientTabs({
  client,
  slots,
  dir,
}: Readonly<{ client: Client; slots: ClientProfileSlots; dir: "rtl" | "ltr" }>): ReactElement {
  const locale = useLocale() as AppLocale;
  const sets = useClientMeasurementSets(client.id);
  const list = useDesigns({ clientId: client.id, limit: PROFILE_DESIGNS_LIMIT });
  const views = useMemo(
    () => (sets.data?.items ?? []).map((set) => toMeasurementSetView(set, new Date(), locale)),
    [sets.data, locale],
  );
  const rows = useMemo(
    () => list.designs.map((design) => toDesignRow(design, new Date(), locale)),
    [list.designs, locale],
  );
  const newest = sets.data?.items[0];
  return (
    <DataState
      isPending={sets.isPending || list.isPending}
      error={sets.error ?? list.error}
      isEmpty={false}
      onRetry={() => {
        void sets.refetch();
        list.refetch();
      }}
    >
      <ClientProfileTabs
        clientId={client.id}
        notes={client.notes}
        ordersCount={client.summary.ordersCount}
        sets={views}
        latestValues={newest ? toKeyValues(newest.measurements) : []}
        dir={dir}
        designs={{ rows, total: list.total }}
        slots={slots}
      />
    </DataState>
  );
}

/**
 * Shows the loaded client with her sets and the edit and delete dialogs.
 *
 * @param props - The client.
 * @returns The content.
 */
function ClientProfileContent({ client, slots }: Readonly<ContentProps>): ReactElement {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { form, onSubmit, pending, reset } = useClientForm({ client, onSaved: () => setEditing(false) });
  const remove = useDeleteClientAction(client.id, () => router.push("/clients"));
  const view = toClientProfileView(client, locale);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <ClientBreadcrumb name={client.name} />
      <ClientProfileHeader
        client={view}
        stats={slots.account}
        actions={
          <>
            {slots.newOrder}
            {slots.actions}
          </>
        }
        onEdit={() => {
          reset();
          setEditing(true);
        }}
        onDelete={() => setDeleting(true)}
      />
      <ClientTabs client={client} slots={slots} dir={DIRECTION[locale]} />
      <ClientFormDialog
        open={editing}
        onOpenChange={setEditing}
        editing
        form={form}
        onSubmit={onSubmit}
        pending={pending}
        dir={DIRECTION[locale]}
      />
      <DeleteClientDialog
        open={deleting}
        onOpenChange={setDeleting}
        name={client.name}
        onConfirm={() => void remove.confirm()}
        pending={remove.pending}
        dir={DIRECTION[locale]}
      />
    </div>
  );
}

/**
 * Loads one client; another user's client (or a bad id) shows the standard not-found page.
 *
 * @param props - The client id.
 * @returns The screen.
 */
export function ClientProfileScreen({ id, slots }: Readonly<ClientProfileScreenProps>): ReactElement {
  const client = useClient(id);
  const error = client.error;
  if (error instanceof ApiError && (error.kind === "not-found" || error.kind === "validation")) notFound();
  return (
    <DataState
      isPending={client.isPending}
      error={error}
      isEmpty={false}
      onRetry={() => void client.refetch()}
      skeleton="profile"
    >
      {client.data ? <ClientProfileContent client={client.data} slots={slots} /> : null}
    </DataState>
  );
}
