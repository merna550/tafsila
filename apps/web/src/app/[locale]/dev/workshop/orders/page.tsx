/** Dev-only gallery of the orders board and list with sample orders at every stage (issue #418); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import type { Order } from "@tafsila/schemas";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { PageHeader } from "@tafsila/ui";
import { OrdersView } from "@/features/orders";
import { WorkshopShell } from "@/features/workshop-shell";
import { ORDER_DETAIL_DEFAULTS } from "@/features/orders/model/order-defaults";

/**
 * Builds a sample order.
 *
 * @param id - Sample id.
 * @param fields - The fields that differ from the base order.
 * @returns A complete order.
 */
function sample(id: string, fields: Pick<Order, "title" | "clientName" | "stage"> & Partial<Order>): Order {
  return {
    id,
    ...ORDER_DETAIL_DEFAULTS,
    clientId: "client",
    pricePiastres: 200000,
    paidPiastres: 80000,
    dueDate: "2027-01-10",
    notes: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...fields,
  };
}

/** One order or more in each stage, one of them late and one fully paid. */
const SAMPLE_ORDERS: readonly Order[] = [
  sample("s1", {
    number: 1059,
    title: "عباية مطرزة",
    clientName: "هبة السيد",
    stage: "waiting_deposit",
    paidPiastres: 0,
  }),
  sample("s2", {
    number: 1058,
    title: "فستان سواريه",
    clientName: "آية محمود",
    stage: "waiting_deposit",
    dueDate: "2026-12-01",
  }),
  sample("s3", {
    number: 1051,
    title: "فستان زفاف",
    clientName: "مريم خالد",
    stage: "measuring",
    pricePiastres: 900000,
  }),
  sample("s4", { number: 1049, title: "طقم بنطلون", clientName: "سلمى عبد الرحمن", stage: "measuring" }),
  sample("s5", {
    number: 1044,
    title: "فستان سهرة كحلي",
    clientName: "منة الله فاروق",
    stage: "sewing",
    dueDate: "2026-12-02",
  }),
  sample("s6", { number: 1043, title: "قفطان", clientName: "رحاب عادل", stage: "sewing" }),
  sample("s7", { number: 1042, title: "فستان خطوبة", clientName: "نورا حسين", stage: "fitting" }),
  sample("s8", {
    number: 1039,
    title: "عباية سوداء",
    clientName: "فاطمة الزهراء",
    stage: "ready",
    paidPiastres: 200000,
  }),
  sample("s9", {
    number: 1041,
    title: "بلوزة حرير",
    clientName: "جنى طارق",
    stage: "delivered",
    paidPiastres: 200000,
  }),
];

/**
 * Shows the board inside the workshop frame.
 *
 * @returns The gallery page.
 */
export default async function OrdersGalleryPage(): Promise<ReactElement> {
  if (loadPublicConfig().appEnv === "production") notFound();
  const t = await getTranslations("orders");
  return (
    <WorkshopShell initial="M" isAdmin>
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <PageHeader title={t("title")} description={t("subtitle", { open: 8 })} />
        <Suspense>
          <OrdersView orders={SAMPLE_ORDERS} today="2026-12-12" />
        </Suspense>
      </div>
    </WorkshopShell>
  );
}
