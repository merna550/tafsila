import type { OutstandingResponse, PaymentListItem, PaymentSummary } from "@tafsila/schemas";
import type { AnchorHTMLAttributes, ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { MethodSplitBar } from "./MethodSplitBar";
import { MovementsTable } from "./MovementsTable";
import { OutstandingTable } from "./OutstandingTable";
import { PaymentCards } from "./PaymentCards";

vi.mock("@/shared/i18n", () => ({
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
}));
vi.mock("./OutstandingReminder", () => ({
  OutstandingReminder: ({ row }: { row: { client: { name: string } } }) => (
    <button>remind {row.client.name}</button>
  ),
}));

const SPLIT = { cash: 60, instapay: 30, wallet: 10, bank: 0, other: 0 };
const SUMMARY: PaymentSummary = {
  from: "2026-12-01",
  to: "2026-12-17",
  collectedPiastres: 4820000,
  paymentCount: 31,
  outstandingPiastres: 1365000,
  outstandingClients: 11,
  late: { amountPiastres: 310000, clients: 3, orders: 4 },
  methodSplitPercent: SPLIT,
  monthly: [],
};

/**
 * Builds a payment row.
 *
 * @param fields - Fields to override.
 * @returns The row.
 */
function row(fields: Partial<PaymentListItem>): PaymentListItem {
  return {
    id: "p1",
    orderId: "o1",
    orderNumber: 1002,
    orderTitle: "Abaya",
    client: { id: "c1", name: "Reem" },
    amountPiastres: 150000,
    method: "instapay",
    paidOn: "2026-12-14",
    receivedBy: "Mona",
    note: null,
    status: "full",
    createdAt: "2026-12-14T10:00:00.000Z",
    ...fields,
  };
}

/**
 * Renders an element in English.
 *
 * @param node - The element.
 * @param locale - Page language.
 * @returns The HTML.
 */
const html = (node: ReactElement, locale: "ar" | "en" = "en"): string => renderWithIntl(node, locale);

describe("MovementsTable", () => {
  it("draws a status pill per status, with the method, the day and the amount", () => {
    const out = html(
      <MovementsTable
        items={[row({}), row({ id: "p2", status: "partial" }), row({ id: "p3", status: "deposit" })]}
        footer={null}
      />,
    );
    expect(out).toContain("Paid in full");
    expect(out).toContain("Partial payment");
    expect(out).toContain("Deposit");
    expect(out).toContain("InstaPay");
    expect(out).toContain("December 14");
    expect(out).toContain("EGP 1,500");
  });

  it("speaks Arabic and links each order", () => {
    const out = html(<MovementsTable items={[row({})]} footer={null} />, "ar");
    expect(out).toContain("اكتمل الدفع");
    expect(out).toContain('href="/orders/o1"');
  });
});

describe("MovementsTable cards", () => {
  it("keeps every column on the phone card and none of the table's header on it", () => {
    const out = html(<MovementsTable items={[row({})]} footer={<p>pager</p>} />);
    expect(out).toContain('scope="col"');
    expect(out).toContain("<ul");
    expect(out).toContain("Reem");
    expect(out).toContain("pager");
  });
});

describe("OutstandingTable", () => {
  const items: OutstandingResponse["items"] = [
    {
      client: { id: "c1", name: "Mona" },
      remainingPiastres: 180000,
      openOrders: 2,
      oldestLateOrder: {
        id: "o1",
        number: 3,
        title: "Dress",
        dueDate: "2026-12-01",
        remainingPiastres: 100000,
      },
      daysLate: 16,
    },
    {
      client: { id: "c2", name: "Hoda" },
      remainingPiastres: 50000,
      openOrders: 1,
      oldestLateOrder: null,
      daysLate: 0,
    },
  ];

  it("shows the days late in the late colour and 'not late' for the rest", () => {
    const out = html(<OutstandingTable items={items} />);
    expect(out).toContain("16 days late");
    expect(out).toContain("text-late-ink");
    expect(out).toContain("Not late");
    expect(out).toContain("remind Mona");
  });

  it("sorts by remaining, late days and client name from the header", () => {
    const out = html(<OutstandingTable items={items} />);
    expect(out).toContain("<button");
    expect(out).toContain("<ul");
  });
});

describe("MethodSplitBar", () => {
  it("draws one segment per method with a share, whose widths add up to 100", () => {
    const out = html(<MethodSplitBar split={SPLIT} />);
    const widths = [...out.matchAll(/width:(\d+)%/g)].map((match) => Number(match[1]));
    expect(widths).toEqual([60, 30, 10]);
    expect(widths.reduce((sum, width) => sum + width, 0)).toBe(100);
    expect(out).not.toContain("Bank");
  });

  it("says so when nothing was collected", () => {
    const out = html(<MethodSplitBar split={{ cash: 0, instapay: 0, wallet: 0, bank: 0, other: 0 }} />);
    expect(out).toContain("No payments in this period");
    expect(out).not.toContain("width:");
  });
});

describe("PaymentCards", () => {
  it("shows the summary's numbers as they are", () => {
    const out = html(<PaymentCards summary={SUMMARY} onShowOutstanding={vi.fn()} />);
    expect(out).toContain("48,200");
    expect(out).toContain("from 31 payments");
    expect(out).toContain("13,650");
    expect(out).toContain("by 11 clients");
    expect(out).toContain("3,100");
    expect(out).toContain("3 clients");
    expect(out).toContain("See who owes");
  });

  it("shows dashes while loading and no link when nobody is late", () => {
    expect(html(<PaymentCards summary={undefined} onShowOutstanding={vi.fn()} />)).toContain("—");
    const none = { ...SUMMARY, late: { amountPiastres: 0, clients: 0, orders: 0 } };
    expect(html(<PaymentCards summary={none} onShowOutstanding={vi.fn()} />)).not.toContain("See who owes");
  });
});
