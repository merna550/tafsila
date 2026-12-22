import type { OrderApprovalState } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { ApprovalPill } from "@/entities/order";
import { renderWithIntl } from "@/shared/i18n/testing";
import type { TimelineRow } from "../model/timeline";
import { AfterApprovalCards } from "./AfterApprovalCards";
import { ApprovalStatusChip, chipState } from "./ApprovalStatusChip";
import { ApprovalTimeline } from "./ApprovalTimeline";
import { ChangeSummaryList } from "./ChangeSummaryList";

const NOW = new Date("2027-01-10T10:00:00.000Z");

/**
 * A live link in a state, expiring on the given day.
 *
 * @param status - Where it stands.
 * @param expiresAt - ISO expiry.
 * @returns The state.
 */
function link(
  status: OrderApprovalState["status"],
  expiresAt = "2027-01-31T10:00:00.000Z",
): OrderApprovalState {
  return { status, expiresAt } as OrderApprovalState;
}

describe("chipState", () => {
  it("reads none, each status, and expired only for a link that is not approved", () => {
    expect(chipState(null, NOW)).toBe("none");
    expect(chipState(link("opened"), NOW)).toBe("opened");
    expect(chipState(link("sent", "2027-01-09T10:00:00.000Z"), NOW)).toBe("expired");
    expect(chipState(link("approved", "2027-01-09T10:00:00.000Z"), NOW)).toBe("approved");
  });
});

describe("ApprovalStatusChip", () => {
  it("says it in both languages", () => {
    expect(renderWithIntl(<ApprovalStatusChip approval={link("opened")} now={NOW} />, "en")).toContain(
      "She saw it and has not approved",
    );
    expect(renderWithIntl(<ApprovalStatusChip approval={null} now={NOW} />, "ar")).toContain(
      "لسه ما اتبعتش رابط",
    );
  });
});

describe("ApprovalPill", () => {
  it("draws nothing without a link, waiting before approval and approved after it", () => {
    expect(renderWithIntl(<ApprovalPill status={null} />, "en")).toBe("");
    expect(renderWithIntl(<ApprovalPill status="noted" />, "en")).toContain("Waiting for approval");
    expect(renderWithIntl(<ApprovalPill status="approved" />, "ar")).toContain("تمت الموافقة");
  });
});

describe("ApprovalTimeline", () => {
  const rows: TimelineRow[] = [
    { key: "1", kind: "sent", at: "2027-01-10T08:00:00.000Z" },
    { key: "2", kind: "note", at: "2027-01-10T09:00:00.000Z", note: "Shorter please" },
    { key: "3", kind: "waiting", at: null },
  ];

  it("shows each row, the note text and how long ago the link was sent", () => {
    const html = renderWithIntl(<ApprovalTimeline rows={rows} now={NOW} />, "en");
    expect(html).toContain("Sent to the client");
    expect(html).toContain("Shorter please");
    expect(html).toContain("Waiting for approval");
    expect(html).toContain("The link was sent");
  });

  it("shows the empty line without rows", () => {
    expect(renderWithIntl(<ApprovalTimeline rows={[]} now={NOW} />, "en")).toContain(
      "Nothing has happened yet.",
    );
  });

  it("shows a change request's reason and differences", () => {
    const change: TimelineRow = {
      key: "c",
      kind: "change",
      at: "2027-01-10T09:00:00.000Z",
      reason: "White satin",
      price: { from: 250000, to: 300000 },
      due: { from: "2027-02-01", to: "2027-02-10" },
    };
    const html = renderWithIntl(<ApprovalTimeline rows={[change]} now={NOW} />, "en");
    expect(html).toContain("Reason: White satin");
    expect(html).toContain("Price EGP 2,500 to EGP 3,000");
    expect(html).toContain("Delivery February 1 to February 10");
  });
});

describe("ChangeSummaryList", () => {
  it("asks for a change when nothing differs and lists differences otherwise", () => {
    expect(renderWithIntl(<ChangeSummaryList summary={{ version: false }} />, "en")).toContain(
      "Change at least one field.",
    );
    const html = renderWithIntl(
      <ChangeSummaryList summary={{ version: true, price: { from: 100, to: 200 } }} />,
      "en",
    );
    expect(html).toContain("Price: EGP 1 to EGP 2");
    expect(html).toContain("Pattern version changes");
  });
});

describe("AfterApprovalCards", () => {
  it("shows the three notes", () => {
    const html = renderWithIntl(<AfterApprovalCards />, "en");
    expect(html).toContain("The specs are locked");
    expect(html).toContain("Any change is a change request");
  });
});
