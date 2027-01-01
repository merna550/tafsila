import { sizeM } from "@tafsila/test-fixtures";
import type { AnchorHTMLAttributes } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { toKeyValues } from "../model/measurement-summary";
import type { ClientRowView } from "../model/client-view";
import { ClientProfileHeader } from "./profile/ClientProfileHeader";
import { ClientsList } from "./ClientsList";
import { useCardMeasurementSet } from "./measurement-set-context";
import { MeasurementSetsSection } from "./MeasurementSetsSection";

vi.mock("@/shared/i18n", () => ({
  DIRECTION: { ar: "rtl", en: "ltr" },
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
}));

const BASE: ClientRowView = {
  id: "a",
  name: "سلمى عادل",
  initial: "س",
  phone: "010 0812 4471",
  area: "مدينة نصر",
  lastOrder: { title: "طقم بنطلون", stage: "sewing" },
  ordersCount: 4,
  lastMeasured: { state: "recent", when: "منذ أسبوعين" },
  balancePiastres: 80000,
  overdue: false,
};
const ROWS: ClientRowView[] = [
  BASE,
  { ...BASE, id: "b", name: "منة الله", lastMeasured: { state: "old", when: "منذ 8 أشهر" }, overdue: true },
  {
    ...BASE,
    id: "c",
    name: "ريم أشرف",
    phone: null,
    lastOrder: null,
    ordersCount: 0,
    lastMeasured: { state: "never", when: "" },
    balancePiastres: 0,
  },
];
const noop = (): void => undefined;

describe("ClientsList", () => {
  const render = (rows: ClientRowView[], locale: "ar" | "en" = "ar"): string =>
    renderWithIntl(
      <ClientsList
        toolbar={null}
        rows={rows}
        query=""
        filter="all"
        page={1}
        total={3}
        onPageChange={noop}
        onClearSearch={noop}
      />,
      locale,
    );

  it("shows phone, last order, orders count and balance with a link to her profile", () => {
    const html = render(ROWS);
    expect(html).toContain("010 0812 4471");
    expect(html).toContain("طقم بنطلون");
    expect(html).toContain("bg-order-sewing");
    expect(html).toContain("800");
    expect(html).toContain('href="/clients/a"');
    expect(html).toContain("<table");
  });

  it("paints old and never-measured red and an overdue balance with the late colours", () => {
    const html = render(ROWS);
    expect(html).toContain("منذ 8 أشهر");
    expect(html).toContain("text-late-ink");
    expect(html).toContain("bg-late-soft");
    expect(html).toContain("لم تُقَس");
  });

  it("shows a dash when she owes nothing and has no order", () => {
    const html = render([ROWS[2] as ClientRowView]);
    expect(html).not.toContain("bg-order-waiting-soft");
    expect(html).toContain("—");
  });

  it("shows the page buttons only when more than one page exists", () => {
    const page = (total: number): string =>
      renderWithIntl(
        <ClientsList
          toolbar={null}
          rows={ROWS}
          query=""
          filter="all"
          page={2}
          total={total}
          onPageChange={noop}
          onClearSearch={noop}
        />,
        "en",
      );
    expect(page(24)).toContain("Showing 21-24 of 24");
    expect(page(24)).toContain('aria-current="page"');
    expect(page(3)).toContain("Showing 1-3 of 3");
    expect(page(3)).not.toContain('aria-current="page"');
  });

  it("puts the phone and the area under the name and has no phone column", () => {
    const html = render(ROWS, "en");
    expect(html).toContain("010 0812 4471");
    expect(html).toContain(" · ");
    expect(html).not.toContain(">Phone<");
    expect(html).toContain("table-compact:@xl:hidden");
  });

  it("renders a card list for narrow containers next to the table", () => {
    const html = render(ROWS, "en");
    expect(html).toContain("@container");
    expect(html).toContain("hidden @xl:block");
    expect(html).toContain("@xl:hidden");
  });

  it("shows no results with a clear-search action for a search without matches", () => {
    const html = renderWithIntl(
      <ClientsList
        toolbar={null}
        rows={[]}
        query="زينب"
        filter="all"
        page={1}
        total={3}
        onPageChange={noop}
        onClearSearch={noop}
      />,
    );
    expect(html).toContain("لا توجد نتائج");
    expect(html).toContain("زينب");
    expect(html).toContain("مسح البحث");
  });
});

describe("ClientsList empty states of the filters", () => {
  it.each(["open", "owes", "old_measurements"] as const)("has its own empty state for %s", (filter) => {
    const html = renderWithIntl(
      <ClientsList
        toolbar={null}
        rows={[]}
        query=""
        filter={filter}
        page={1}
        total={3}
        onPageChange={noop}
        onClearSearch={noop}
      />,
      "en",
    );
    expect(html).not.toContain("No results");
    expect(html).toContain("Show everyone");
  });
});

describe("ClientProfileHeader", () => {
  const client = {
    id: "a",
    name: "Salma",
    initial: "S",
    notes: "Likes loose cuts",
    since: "March 2026",
    phone: "010 0812 4471",
    area: "Nasr City",
    tags: ["VIP"],
  };

  it("shows name, phone, area, since date, tags and the actions", () => {
    const html = renderWithIntl(<ClientProfileHeader client={client} onEdit={noop} onDelete={noop} />, "en");
    expect(html).toContain("Salma");
    expect(html).toContain("010 0812 4471");
    expect(html).toContain("Nasr City");
    expect(html).toContain("Client since March 2026");
    expect(html).toContain("VIP");
    expect(html).toContain("New pattern for her");
    expect(html).toContain("More actions");
  });

  it("leaves out the tags when there are none", () => {
    const html = renderWithIntl(
      <ClientProfileHeader client={{ ...client, tags: [] }} onEdit={noop} onDelete={noop} />,
      "en",
    );
    expect(html).not.toContain("VIP");
  });
});

describe("MeasurementSetsSection", () => {
  const set = { id: "s1", label: "Summer", sizeLabel: "M", when: "yesterday" };
  const older = { id: "s2", label: "Winter", sizeLabel: null, when: "3 months ago" };

  it("shows an empty state and the new-measurements link with no sets", () => {
    const html = renderWithIntl(<MeasurementSetsSection clientId="c1" sets={[]} latestValues={[]} />, "en");
    expect(html).toContain("No measurements yet");
    expect(html).toContain('href="/clients/c1/measurements/new"');
    expect(html).toContain("(0)");
  });

  it("expands the newest set with six values in cm and lists older sets as links", () => {
    const html = renderWithIntl(
      <MeasurementSetsSection clientId="c1" sets={[set, older]} latestValues={toKeyValues(sizeM)} />,
      "en",
    );
    expect(html).toContain("Latest");
    expect(html).toContain("Based on size M");
    expect(html.match(/ cm</g)).toHaveLength(6);
    expect(html).toContain('href="/clients/c1/measurements/s2"');
    expect(html).toContain("(2)");
  });

  /**
   * A slot that names the set it sits in, as the real action does.
   *
   * @returns A button carrying the set id.
   */
  function SlotProbe() {
    const current = useCardMeasurementSet();
    return <button type="button">{`act-${current.id}`}</button>;
  }

  it("puts the action on the newest set and on older ones, beside the link and never inside it", () => {
    const html = renderWithIntl(
      <MeasurementSetsSection
        clientId="c1"
        sets={[set, older]}
        latestValues={toKeyValues(sizeM)}
        setAction={<SlotProbe />}
      />,
      "en",
    );
    expect(html).toContain("act-s1");
    expect(html).toContain("act-s2");
    expect(html).not.toMatch(/<a [^>]*>(?:(?!<\/a>).)*<button/s);
  });

  it("shows no action when the page gives none", () => {
    const html = renderWithIntl(
      <MeasurementSetsSection clientId="c1" sets={[older]} latestValues={[]} />,
      "en",
    );
    expect(html).not.toContain("<button");
  });
});
