/* eslint-disable no-magic-numbers -- fixture data */
/** Shared report fixtures for tests and screenshots: one client statement, one measurement card and one workshop income report. */
import type { ClientStatement, MeasurementCard, ReportData, WorkshopIncome } from "@tafsila/schemas";
import { sizeM } from "./measurements";

/** The workshop header every fixture carries. */
const HEADER = { name: "Atelier Marna", area: "Nasr City, Cairo", phone: "+201000000002" } as const;

/** The client every fixture is about. */
const CLIENT = {
  id: "00000000-0000-4000-8000-0000000000a1",
  name: "Salma Abdelrahman",
  phone: "+201008124471",
  area: "Maadi",
} as const;

/** Every part on. */
const INCLUDE = { orders: true, payments: true, totals: true, notes: true } as const;

/**
 * Builds a client statement with the given number of order and payment lines (the numbers repeat after the first few).
 *
 * @param lines - How many orders; the same number of payments is added.
 * @returns The statement.
 */
export function buildStatement(lines = 3): ClientStatement {
  const orders = Array.from({ length: lines }, (_, index) => ({
    id: `00000000-0000-4000-8000-00000000b${String(index).padStart(3, "0")}`,
    number: 1000 + index,
    title: `Piece ${String(index + 1)}`,
    stage: "sewing" as const,
    createdOn: "2026-03-18",
    pricePiastres: 350_000,
    paidPiastres: 250_000,
    remainingPiastres: 100_000,
  }));
  const payments = orders.map((order, index) => ({
    id: `00000000-0000-4000-8000-00000000c${String(index).padStart(3, "0")}`,
    orderId: order.id,
    orderNumber: order.number,
    paidOn: "2026-04-20",
    method: index % 2 === 0 ? ("cash" as const) : ("instapay" as const),
    amountPiastres: 250_000,
    note: index === 0 ? "Deposit" : null,
  }));
  return {
    kind: "client_statement",
    header: HEADER,
    from: "2026-01-01",
    to: "2026-11-14",
    include: INCLUDE,
    client: CLIENT,
    orders,
    payments,
    totals: {
      pricePiastres: 350_000 * lines,
      paidPiastres: 250_000 * lines,
      paidInPeriodPiastres: 250_000 * lines,
      remainingPiastres: 100_000 * lines,
    },
  };
}

/** A client statement with three orders and three payments, 800 EGP remaining. */
export const statementReport: ClientStatement = buildStatement(3);

/** A measurement card with the standard size M set and a note. */
export const measurementCardReport: MeasurementCard = {
  kind: "measurement_card",
  header: HEADER,
  from: "2026-01-01",
  to: "2026-11-14",
  include: INCLUDE,
  client: { ...CLIENT, notes: "Prefers loose sleeves" },
  set: {
    id: "00000000-0000-4000-8000-0000000000d1",
    label: "Wedding fitting",
    sizeLabel: "M",
    measurements: sizeM,
    createdAt: "2026-10-01T10:00:00.000Z",
  },
};

/** A workshop income report: 30,000 EGP collected over two months, 60% cash. */
export const incomeReport: WorkshopIncome = {
  kind: "workshop_income",
  header: HEADER,
  from: "2026-10-01",
  to: "2026-11-14",
  include: INCLUDE,
  totals: { collectedPiastres: 3_000_000, paymentCount: 12 },
  byMethod: [
    { method: "cash", amountPiastres: 1_800_000, percent: 60 },
    { method: "instapay", amountPiastres: 1_200_000, percent: 40 },
  ],
  byMonth: [
    { month: "2026-10", amountPiastres: 1_500_000 },
    { month: "2026-11", amountPiastres: 1_500_000 },
  ],
};

/** The three fixtures, by kind. */
export const reportFixtures: Readonly<Record<ReportData["kind"], ReportData>> = {
  client_statement: statementReport,
  measurement_card: measurementCardReport,
  workshop_income: incomeReport,
};
