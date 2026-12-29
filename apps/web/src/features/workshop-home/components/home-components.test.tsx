import type { WorkshopHome } from "@tafsila/schemas";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { HomeStatCards } from "./HomeStatCards";
import { LateRows } from "./LateRows";
import { MonthlyCollectedChart } from "./MonthlyCollectedChart";
import { OrderStageBar } from "./OrderStageBar";
import { TodayAppointments } from "./TodayAppointments";

vi.mock("@/shared/i18n", () => ({
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
}));
vi.mock("@/features/orders", () => ({
  useOrder: () => ({ data: { id: "o1" } }),
  LatePaymentReminder: (): ReactNode => <button type="button">REMIND</button>,
}));

/** A home body with some numbers. */
const home: WorkshopHome = {
  collected: { thisMonthPiastres: 482000, lastMonthPiastres: 430000, changePercent: 12 },
  owed: { piastres: 136500, lateCount: 2, latePiastres: 31000 },
  orders: {
    open: 23,
    deliveredThisWeek: 5,
    byStage: [
      { stage: "waiting_deposit", count: 3 },
      { stage: "measuring", count: 0 },
      { stage: "sewing", count: 7 },
      { stage: "fitting", count: 4 },
      { stage: "ready", count: 4 },
    ],
  },
  clients: { newThisMonth: 9, total: 147 },
  appointmentsToday: [
    {
      orderId: "o1",
      orderNumber: 1001,
      orderTitle: "Engagement dress",
      clientName: "Nora",
      stage: "fitting",
      kind: "fitting",
      at: "2026-12-17T09:00:00.000Z",
    },
  ],
  monthly: ["07", "08", "09", "10", "11", "12"].map((m, i) => ({
    month: `2026-${m}`,
    collectedPiastres: (i + 1) * 100000,
  })),
  lateTop: [
    {
      clientName: "Mennat",
      orderId: "o1",
      orderNumber: 1001,
      orderTitle: "Navy dress",
      remainingPiastres: 180000,
      daysLate: 12,
    },
  ],
};

/** The money parts of the sample, which are never null here. */
const monthly = home.monthly!;
const lateTop = home.lateTop!;

describe("HomeStatCards", () => {
  it("shows the four numbers with their hints", () => {
    const html = renderWithIntl(<HomeStatCards home={home} />, "en");
    expect(html).toContain("EGP 4,820");
    expect(html).toContain("Up 12% on last month");
    expect(html).toContain("EGP 1,365");
    expect(html).toContain("Of which EGP 310 late");
    expect(html).toContain(">23<");
    expect(html).toContain('<span class="sr-only">23</span>');
    expect(html).toContain("5 delivered this week");
    expect(html).toContain("147 clients in total");
  });

  it("shows zeros and a calm hint for a new workshop", () => {
    const empty = {
      ...home,
      collected: { thisMonthPiastres: 0, lastMonthPiastres: 0, changePercent: null },
      owed: { piastres: 0, lateCount: 0, latePiastres: 0 },
    };
    const html = renderWithIntl(<HomeStatCards home={empty} />, "en");
    expect(html).toContain("Nothing collected last month");
    expect(html).toContain("EGP 0");
  });
});

describe("HomeStatCards without the money permission", () => {
  it("shows only the order and client cards", () => {
    const html = renderWithIntl(
      <HomeStatCards home={{ ...home, collected: null, owed: null, monthly: null, lateTop: null }} />,
      "en",
    );
    expect(html).not.toContain("card-collected");
    expect(html).not.toContain("card-owed");
    expect(html).toContain("card-open");
    expect(html).toContain("card-clients");
  });
});

describe("OrderStageBar", () => {
  it("draws only the stages with orders, with the order tokens, and lists every count", () => {
    const html = renderWithIntl(<OrderStageBar byStage={home.orders.byStage} />, "en");
    expect(html).toContain("bg-order-sewing");
    expect(html).not.toContain('class="bg-order-measuring"');
    expect(html).toContain('data-testid="stage-count-measuring"');
    expect(html).toContain("<strong>7</strong>");
    expect(html).toContain('href="/orders"');
    expect(html).toContain("animate-grow");
    expect(html).toContain("origin-start");
  });
});

describe("TodayAppointments", () => {
  it("lists the visit with its time in Cairo and its kind", () => {
    const html = renderWithIntl(<TodayAppointments items={home.appointmentsToday} />, "en");
    expect(html).toContain("11:00");
    expect(html).toContain("Nora");
    expect(html).toContain(">Fitting<");
    expect(html).toContain('href="/orders/o1"');
  });

  it("says so when nobody comes today", () => {
    expect(renderWithIntl(<TodayAppointments items={[]} />, "en")).toContain("No appointments today.");
  });
});

describe("MonthlyCollectedChart", () => {
  it("has a text alternative with every month and a hidden table", () => {
    const html = renderWithIntl(<MonthlyCollectedChart monthly={monthly} />, "en");
    expect(html).toContain('role="img"');
    expect(html).toContain("December: EGP 6,000");
    expect(html).toContain('class="sr-only"');
    expect(html.match(/<tr[ >]/g)).toHaveLength(7);
    expect(html).toContain("bg-primary-soft");
  });

  it("gives the empty chart a hint", () => {
    const zero = monthly.map((m) => ({ ...m, collectedPiastres: 0 }));
    expect(renderWithIntl(<MonthlyCollectedChart monthly={zero} />, "en")).toContain("Nothing collected yet");
  });
});

describe("LateRows", () => {
  it("lists the late row with its days and the reminder button", () => {
    const html = renderWithIntl(<LateRows rows={lateTop} />, "en");
    expect(html).toContain("Mennat");
    expect(html).toContain("EGP 1,800");
    expect(html).toContain("12 days late");
    expect(html).toContain("REMIND");
    expect(html).toContain('href="/payments"');
  });

  it("is a table with a row test id, and a card copy for a narrow card", () => {
    const html = renderWithIntl(<LateRows rows={lateTop} />, "en");
    expect(html).toContain("<table");
    expect(html).toContain('data-testid="late-row"');
    expect(html).toContain('scope="row"');
    expect(html.match(/data-testid="late-row"/g)).toHaveLength(1);
  });

  it("says delivered-not-paid for a row with 0 days", () => {
    const rows = [{ ...lateTop[0]!, daysLate: 0 }];
    expect(renderWithIntl(<LateRows rows={rows} />, "en")).toContain("Delivered, not paid");
  });

  it("says nothing is late when the list is empty", () => {
    expect(renderWithIntl(<LateRows rows={[]} />, "en")).toContain("No late payments");
  });
});
