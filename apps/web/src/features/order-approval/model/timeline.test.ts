import type { OrderApprovalState, OrderEvent } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { buildTimeline } from "./timeline";

/**
 * Builds an event.
 *
 * @param kind - Event kind.
 * @param at - ISO time.
 * @param data - Event data.
 * @returns The event.
 */
function event(kind: OrderEvent["kind"], at: string, data: Record<string, unknown> = {}): OrderEvent {
  return { id: `${kind}-${at}`, kind, fromStage: null, toStage: null, actorId: null, data, at };
}

/**
 * Builds the state of a live link.
 *
 * @param status - Where the link stands.
 * @param note - The client's note.
 * @returns The state.
 */
function state(status: OrderApprovalState["status"], note: string | null = null): OrderApprovalState {
  return {
    status,
    createdAt: "2027-01-01T10:00:00.000Z",
    expiresAt: "2027-01-31T10:00:00.000Z",
    openedAt: null,
    notedAt: null,
    approvedAt: null,
    note,
    snapshot: {
      title: "Dress",
      garmentType: null,
      fabricNote: null,
      liningNote: null,
      measurementsOn: null,
      pricePiastres: 1000,
      depositPiastres: 0,
      dueDate: null,
    },
    drift: [],
  };
}

describe("buildTimeline", () => {
  it("is empty without a link", () => {
    expect(buildTimeline([event("approval_sent", "2027-01-01T10:00:00Z")], null)).toEqual([]);
  });

  it("shows sent, opened, the note with its text and approved in order, and no waiting row once approved", () => {
    const rows = buildTimeline(
      [
        event("approval_approved", "2027-01-01T13:00:00Z"),
        event("approval_sent", "2027-01-01T10:00:00Z"),
        event("approval_note", "2027-01-01T12:00:00Z"),
        event("approval_opened", "2027-01-01T11:00:00Z"),
      ],
      state("approved", "Shorter please"),
    );
    expect(rows.map((row) => row.kind)).toEqual(["sent", "opened", "note", "approved"]);
    expect(rows[2]?.note).toBe("Shorter please");
  });

  it("ends with a waiting row while the link is not approved", () => {
    const rows = buildTimeline([event("approval_sent", "2027-01-01T10:00:00Z")], state("sent"));
    expect(rows.map((row) => row.kind)).toEqual(["sent", "waiting"]);
    expect(rows.at(-1)?.at).toBeNull();
  });

  it("shows only the live link's steps and keeps the change request with its reason and differences", () => {
    const rows = buildTimeline(
      [
        event("approval_sent", "2027-01-01T10:00:00Z"),
        event("approval_approved", "2027-01-01T11:00:00Z"),
        event("approval_sent", "2027-01-02T10:00:00Z"),
        event("change_request", "2027-01-02T10:00:00Z", {
          reason: "White satin",
          price: { from: 250000, to: 300000 },
          dueDate: { from: "2027-02-01", to: "2027-02-10" },
          fabric: true,
        }),
      ],
      state("sent"),
    );
    expect(rows.map((row) => row.kind)).toEqual(["change", "sent", "waiting"]);
    expect(rows[0]).toMatchObject({
      reason: "White satin",
      price: { from: 250000, to: 300000 },
      due: { from: "2027-02-01", to: "2027-02-10" },
      touched: ["fabric"],
    });
  });

  it("ignores other event kinds and leaves missing steps out", () => {
    const rows = buildTimeline(
      [event("stage", "2027-01-01T09:00:00Z"), event("approval_approved", "2027-01-01T11:00:00Z")],
      state("approved"),
    );
    expect(rows.map((row) => row.kind)).toEqual(["approved"]);
  });
});
