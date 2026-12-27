/** The five tabs of the client profile: overview, measurements, orders, patterns and payments. */
import { Card, Tabs } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import type { DesignRow } from "@/entities/design";
import type { MeasurementSetView } from "../../model/client-view";
import type { KeyValue } from "../../model/measurement-summary";
import { ClientDesignsSection } from "../ClientDesignsSection";
import { MeasurementSetsSection } from "../MeasurementSetsSection";
import { KeyMeasurementsCard } from "./KeyMeasurementsCard";
import type { ClientProfileSlots } from "./profile-slots";

/** Designs shown in the overview. */
const OVERVIEW_DESIGNS = 3;

/** Props for {@link ClientProfileTabs}. */
interface ClientProfileTabsProps {
  /** Client id. */
  readonly clientId: string;
  /** Notes about her, or null. */
  readonly notes: string | null;
  /** How many orders she has (the tab shows the count). */
  readonly ordersCount: number;
  /** Her sets, newest first, as card views. */
  readonly sets: readonly MeasurementSetView[];
  /** Key values of the newest set. */
  readonly latestValues: readonly KeyValue[];
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
  /** Her latest designs and their total. */
  readonly designs: { readonly rows: readonly DesignRow[]; readonly total: number };
  /** Order parts filled by the page. */
  readonly slots: ClientProfileSlots;
}

/**
 * The overview tab: two columns, key measurements and orders, then account, patterns and notes.
 *
 * @param props - What the tabs show, and the "see all measurements" handler.
 * @returns The overview.
 */
function ProfileOverview(
  props: Readonly<ClientProfileTabsProps & { readonly onSeeAll: () => void }>,
): ReactElement {
  const { clientId, notes, sets, latestValues, designs, slots, onSeeAll } = props;
  const tNotes = useTranslations("clients.profile");
  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
        <KeyMeasurementsCard
          clientId={clientId}
          latest={sets[0]}
          values={latestValues}
          total={sets.length}
          onSeeAll={onSeeAll}
        />
        {slots.recentOrders}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        {slots.account}
        <Card>
          <ClientDesignsSection
            clientId={clientId}
            designs={designs.rows.slice(0, OVERVIEW_DESIGNS)}
            total={designs.total}
          />
        </Card>
        <Card title={tNotes("notes")}>
          <p className="whitespace-pre-line break-words text-base text-text">
            {notes ?? <span className="text-sm text-muted">{tNotes("noNotes")}</span>}
          </p>
        </Card>
      </div>
    </div>
  );
}

/**
 * Renders the tabs. The overview has two columns: key measurements and orders, then account, patterns and notes.
 *
 * @param props - What each tab shows.
 * @returns The tabs.
 */
export function ClientProfileTabs(props: Readonly<ClientProfileTabsProps>): ReactElement {
  const { clientId, ordersCount, sets, latestValues, dir, designs, slots } = props;
  const t = useTranslations("clients.profile.tabs");
  const [tab, setTab] = useState("overview");
  const overview = <ProfileOverview {...props} onSeeAll={() => setTab("measurements")} />;
  return (
    <Tabs
      label={t("label")}
      dir={dir}
      value={tab}
      onValueChange={setTab}
      items={[
        { value: "overview", label: t("overview"), content: overview },
        {
          value: "measurements",
          label: t("measurements"),
          content: (
            <MeasurementSetsSection
              clientId={clientId}
              sets={sets}
              latestValues={latestValues}
              setAction={slots.setAction}
            />
          ),
        },
        { value: "orders", label: t("orders", { count: ordersCount }), content: slots.ordersTab },
        {
          value: "patterns",
          label: t("patterns"),
          content: <ClientDesignsSection clientId={clientId} designs={designs.rows} total={designs.total} />,
        },
        { value: "payments", label: t("payments"), content: slots.paymentsTab },
      ]}
    />
  );
}
