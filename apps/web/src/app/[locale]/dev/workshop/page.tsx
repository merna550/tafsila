/** Dev-only gallery of the workshop look: the shell, the clients list and the order stage colours, with sample data (issue #409). */
import { loadPublicConfig } from "@tafsila/config";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { Button } from "@tafsila/ui";
import { ClientsHeading, ClientsList, type ClientRowView } from "@/features/clients";
import { WorkshopShell } from "@/features/workshop-shell";

/** Sample rows: an owing client, a late one with old measurements, and one never measured. */
const SAMPLE_ROWS: readonly ClientRowView[] = [
  {
    id: "a",
    name: "سلمى عبد الرحمن",
    initial: "س",
    phone: "010 0812 4471",
    area: "مدينة نصر",
    lastOrder: { title: "طقم بنطلون", stage: "sewing" },
    ordersCount: 4,
    lastMeasured: { state: "recent", when: "منذ أسبوعين" },
    balancePiastres: 80000,
    overdue: false,
  },
  {
    id: "b",
    name: "منة الله فاروق",
    initial: "م",
    phone: "011 2900 3318",
    area: "الدقي",
    lastOrder: { title: "فستان سهرة", stage: "fitting" },
    ordersCount: 6,
    lastMeasured: { state: "old", when: "منذ 5 أشهر" },
    balancePiastres: 180000,
    overdue: true,
  },
  {
    id: "c",
    name: "هبة السيد",
    initial: "ه",
    phone: "010 9771 2050",
    area: "شبرا",
    lastOrder: null,
    ordersCount: 0,
    lastMeasured: { state: "never", when: "" },
    balancePiastres: 0,
    overdue: false,
  },
];

/** The six order stages, as token names, so the page proves the shared colours exist. */
const STAGES = ["waiting", "measuring", "sewing", "fitting", "ready", "delivered"] as const;

/** Class of one stage pill: soft background, ink text and the dot colour. */
const PILL: Record<(typeof STAGES)[number], string> = {
  waiting: "bg-order-waiting-soft text-order-waiting-ink",
  measuring: "bg-order-measuring-soft text-order-measuring-ink",
  sewing: "bg-order-sewing-soft text-order-sewing-ink",
  fitting: "bg-order-fitting-soft text-order-fitting-ink",
  ready: "bg-order-ready-soft text-order-ready-ink",
  delivered: "bg-order-delivered-soft text-order-delivered-ink",
};
/** Dot colour of each stage. */
const DOT: Record<(typeof STAGES)[number], string> = {
  waiting: "bg-order-waiting",
  measuring: "bg-order-measuring",
  sewing: "bg-order-sewing",
  fitting: "bg-order-fitting",
  ready: "bg-order-ready",
  delivered: "bg-order-delivered",
};

/**
 * Shows the workshop frame around the clients list and the stage colours; answers 404 in production.
 *
 * @returns The gallery page.
 */
export default async function WorkshopGalleryPage(): Promise<ReactElement> {
  if (loadPublicConfig().appEnv === "production") notFound();
  const t = await getTranslations("clients");
  return (
    <WorkshopShell initial="M" isAdmin>
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <ClientsHeading total={SAMPLE_ROWS.length} action={<Button>{t("new")}</Button>} />
        <ClientsList
          rows={SAMPLE_ROWS}
          query=""
          filter="all"
          hasMore={false}
          isLoadingMore={false}
          onLoadMore={() => undefined}
          onClearSearch={() => undefined}
        />
        <div className="flex flex-wrap gap-3" aria-hidden="true">
          {STAGES.map((stage) => (
            <span
              key={stage}
              className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold ${PILL[stage]}`}
            >
              <span className={`size-3 rounded-full ${DOT[stage]}`} />
              {stage}
            </span>
          ))}
        </div>
      </div>
    </WorkshopShell>
  );
}
