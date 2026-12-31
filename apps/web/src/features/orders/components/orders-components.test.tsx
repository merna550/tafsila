import type { Order } from "@tafsila/schemas";
import type { AnchorHTMLAttributes, ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { OrderAccountCard } from "./OrderAccountCard";
import { OrderClientCard } from "./OrderClientCard";
import { OrderPatternCard } from "./OrderPatternCard";
import { OrderPieceCard } from "./OrderPieceCard";
import { OrderStageTrack } from "./OrderStageTrack";
import { OrdersView, OrdersViewSwitch, useOrdersViewState } from "./OrdersView";
import { OrdersBoard } from "./OrdersBoard";
import { ORDER_DETAIL_DEFAULTS } from "@/features/orders/model/order-defaults";

let viewParam: string | null = null;
let queryParam: string | null = null;
vi.mock("next/navigation", () => ({
  useSearchParams: () => ({ get: (key: string) => (key === "q" ? queryParam : viewParam) }),
}));
vi.mock("@/shared/i18n", () => ({
  DIRECTION: { ar: "rtl", en: "ltr" },
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
}));

/**
 * Builds an order with the given fields.
 *
 * @param fields - Fields to override.
 * @returns A complete order.
 */
function order(fields: Partial<Order>): Order {
  return {
    ...ORDER_DETAIL_DEFAULTS,
    id: "o1",
    clientId: "c1",
    clientName: "هبة السيد",
    title: "عباية مطرزة",
    stage: "sewing",
    pricePiastres: 200000,
    paidPiastres: 50000,
    dueDate: null,
    notes: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...fields,
  };
}
const noop = (): void => undefined;

describe("OrdersBoard", () => {
  it("draws one column per stage with counts and a card linking to the order", () => {
    const html = renderWithIntl(
      <OrdersBoard orders={[order({}), order({ id: "o2", stage: "ready" })]} today="2026-12-12" />,
      "ar",
    );
    for (const name of [
      "بانتظار العربون",
      "القياس والباترون",
      "القص والخياطة",
      "البروفة",
      "جاهز",
      "تم التسليم",
    ]) {
      expect(html).toContain(name);
    }
    expect(html).toContain('href="/orders/o1"');
    expect(html).toContain("عباية مطرزة");
  });

  it("marks an overdue order late and a settled order paid", () => {
    const html = renderWithIntl(
      <OrdersBoard
        orders={[order({ dueDate: "2026-12-01" }), order({ id: "o2", paidPiastres: 200000 })]}
        today="2026-12-12"
      />,
      "ar",
    );
    expect(html).toContain("متأخر");
    expect(html).toContain("مدفوع");
  });

  it("uses the stage tokens, never raw colours", () => {
    const html = renderWithIntl(<OrdersBoard orders={[order({})]} today="2026-12-12" />, "en");
    expect(html).toContain("bg-order-sewing");
    expect(html).not.toMatch(/#[0-9a-f]{6}/i);
  });
});

describe("OrderStageTrack", () => {
  it("fills the stages up to the current one and marks it", () => {
    const html = renderWithIntl(<OrderStageTrack stage="sewing" />, "en");
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html.match(/bg-order-/g)).toHaveLength(3);
  });
});

describe("OrderAccountCard", () => {
  it("shows price, paid and what remains, and offers to record a payment", () => {
    const html = renderWithIntl(<OrderAccountCard order={order({})} onRecordPayment={noop} />, "en");
    expect(html).toContain("EGP 2,000");
    expect(html).toContain("EGP 500");
    expect(html).toContain("EGP 1,500");
    expect(html).toContain("Record a payment");
  });

  it("disables the payment button when nothing is owed", () => {
    const html = renderWithIntl(
      <OrderAccountCard order={order({ paidPiastres: 200000 })} onRecordPayment={noop} />,
      "en",
    );
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Record a payment/);
  });
});

describe("order cards", () => {
  it("shows #number on a board card", () => {
    const html = renderWithIntl(<OrdersBoard orders={[order({ number: 1042 })]} today="2026-12-12" />, "en");
    expect(html).toContain("#1042");
  });

  it("shows a date after each reached stage (a dash when unknown) and nothing after the others", () => {
    const html = renderWithIntl(
      <OrderStageTrack stage="measuring" dates={{ measuring: "2026-11-03T10:00:00.000Z" }} />,
      "en",
    );
    expect(html).toContain("November 3");
    expect(html).toMatch(/data-testid="stage-date-waiting_deposit"[^>]*>—/);
    expect(html).not.toContain("stage-date-sewing");
  });

  it("shows the piece facts and the notes", () => {
    const html = renderWithIntl(
      <OrderPieceCard
        onEdit={noop}
        order={order({ garmentType: "فستان سهرة", fabricNote: "ساتان", notes: "كم طويل" })}
      />,
      "en",
    );
    expect(html).toContain("فستان سهرة");
    expect(html).toContain("ساتان");
    expect(html).toContain("كم طويل");
  });

  it("links the pattern card to the version, its projector page, or says there is none", () => {
    const linked = renderWithIntl(
      <OrderPatternCard designId="d1" versionId="v1" designTitle="قصة أميرة" versionNo={3} />,
      "en",
    );
    expect(linked).toContain('href="/designs/d1/versions/v1"');
    expect(linked).toContain('href="/designs/d1/versions/v1/projector"');
    expect(linked).toContain("قصة أميرة · version 3");
    const none = renderWithIntl(
      <OrderPatternCard designId={null} versionId={null} designTitle={undefined} versionNo={undefined} />,
      "en",
    );
    expect(none).toContain("No pattern is linked");
  });

  it("shows the client phone and the measurement set the order uses", () => {
    const html = renderWithIntl(
      <OrderClientCard
        clientId="c1"
        name="نورا حسين"
        phone="+201012345678"
        measurements={{ id: "m1", createdAt: "2026-11-03T10:00:00.000Z" }}
      />,
      "en",
    );
    expect(html).toContain("+201012345678");
    expect(html).toContain('href="/clients/c1/measurements/m1"');
    expect(html).toContain("November 3");
  });
});

/**
 * Wires the header switch and the view the way the orders screen does.
 *
 * @param props - The orders to show.
 * @param props.orders - Sample orders.
 * @returns The switch and the view.
 */
function ViewHarness({ orders }: Readonly<{ orders: Order[] }>): ReactElement {
  const state = useOrdersViewState();
  return (
    <>
      <OrdersViewSwitch state={state} />
      <OrdersView orders={orders} today="2026-12-12" state={state} />
    </>
  );
}

describe("order list rows", () => {
  it("shows how far the due date is and the paid share", () => {
    viewParam = "list";
    const html = renderWithIntl(
      <ViewHarness orders={[order({ dueDate: "2026-12-10", pricePiastres: 100000, paidPiastres: 25000 })]} />,
      "en",
    );
    viewParam = null;
    expect(html).toContain("2 days late");
    expect(html).toContain("of EGP 1,000");
  });
});

describe("OrdersView", () => {
  it("opens as a board by default and as the table with a search box for ?view=list", () => {
    const orders = [order({ number: 1042 })];
    viewParam = null;
    expect(renderWithIntl(<ViewHarness orders={orders} />, "en")).not.toContain("<table");
    viewParam = "list";
    const html = renderWithIntl(<ViewHarness orders={orders} />, "en");
    expect(html).toContain("<table");
    expect(html).toContain('type="search"');
    expect(html).toContain("#1042");
  });

  it("opens the list filtered by ?q= (the home search)", () => {
    const orders = [
      order({ number: 1042, title: "Abaya" }),
      order({ id: "o2", number: 1043, title: "Suit" }),
    ];
    viewParam = null;
    queryParam = "suit";
    const html = renderWithIntl(<ViewHarness orders={orders} />, "en");
    queryParam = null;
    expect(html).toContain("Suit");
    expect(html).not.toContain("Abaya");
  });
});
