import { describe, expect, it } from "vitest";
import { createMemoryIncomingRequestRepository } from "../adapters/memory/incoming-request-repository";
import { createMemoryStore } from "../adapters/memory/memory-store";
import { createMemoryPhotoStorage } from "../adapters/memory/photo-storage";
import { expireIncomingRequests } from "./incoming-requests";

const OWNER = "aaaaaaaa-0000-4000-8000-00000000000a";
const OLD = "00000000-0000-4000-8000-0000000000e1";
const ACCEPTED = "00000000-0000-4000-8000-0000000000e2";
const FRESH = "00000000-0000-4000-8000-0000000000e3";
const DAY_MS = 86_400_000;

/**
 * Builds a stored request row.
 *
 * @param id - Request id.
 * @param status - Row status.
 * @param expiresAt - ISO expiry.
 * @returns The row.
 */
function row(id: string, status: "new" | "accepted", expiresAt: string) {
  return {
    id,
    ownerId: OWNER,
    name: "n",
    phone: "+201001234567",
    piece: "p",
    note: null,
    neededBy: null,
    measurements: null,
    photoPaths: [`${OWNER}/${id}/1.jpg`],
    status,
    createdAt: "2026-01-01T00:00:00.000Z",
    expiresAt,
  };
}

describe("expireIncomingRequests (the nightly job)", () => {
  it("deletes expired unaccepted requests and their photos, and keeps accepted and fresh ones", async () => {
    const now = new Date("2027-03-01T01:00:00.000Z");
    const store = createMemoryStore();
    store.incomingRequests.push(
      row(OLD, "new", new Date(now.getTime() - DAY_MS).toISOString()),
      row(ACCEPTED, "accepted", new Date(now.getTime() - DAY_MS).toISOString()),
      row(FRESH, "new", new Date(now.getTime() + DAY_MS).toISOString()),
    );
    const requestPhotoStorage = createMemoryPhotoStorage();
    for (const r of store.incomingRequests) requestPhotoStorage.put(r.photoPaths[0] ?? "");
    const incomingRequests = createMemoryIncomingRequestRepository(store, { now: () => now });
    const deleted = await expireIncomingRequests({
      incomingRequests,
      requestPhotoStorage,
      clock: { now: () => now },
    });
    expect(deleted).toBe(1);
    expect(store.incomingRequests.map((r) => r.id).sort((a, b) => a.localeCompare(b))).toEqual([
      ACCEPTED,
      FRESH,
    ]);
    expect([...requestPhotoStorage.objects].sort((a, b) => a.localeCompare(b))).toEqual([
      `${OWNER}/${ACCEPTED}/1.jpg`,
      `${OWNER}/${FRESH}/1.jpg`,
    ]);
  });

  it("does nothing when nothing expired, and the photos stay when the storage fails", async () => {
    const now = new Date("2027-03-01T01:00:00.000Z");
    const store = createMemoryStore();
    store.incomingRequests.push(row(OLD, "new", new Date(now.getTime() - DAY_MS).toISOString()));
    const incomingRequests = createMemoryIncomingRequestRepository(store, { now: () => now });
    const failing = {
      ...createMemoryPhotoStorage(),
      removeFolder: () => Promise.reject(new Error("storage down")),
    };
    expect(
      await expireIncomingRequests({
        incomingRequests,
        requestPhotoStorage: failing,
        clock: { now: () => now },
      }),
    ).toBe(0);
    expect(store.incomingRequests).toHaveLength(1);
    const empty = createMemoryStore();
    expect(
      await expireIncomingRequests({
        incomingRequests: createMemoryIncomingRequestRepository(empty, { now: () => now }),
        requestPhotoStorage: createMemoryPhotoStorage(),
        clock: { now: () => now },
      }),
    ).toBe(0);
  });

  it("goes on when one folder fails: only cleaned rows are deleted, the failing one is retried later", async () => {
    const now = new Date("2027-03-01T01:00:00.000Z");
    const store = createMemoryStore();
    const past = new Date(now.getTime() - DAY_MS).toISOString();
    store.incomingRequests.push(row(OLD, "new", past), row(FRESH, "new", past));
    const incomingRequests = createMemoryIncomingRequestRepository(store, { now: () => now });
    const base = createMemoryPhotoStorage();
    const flaky = {
      ...base,
      removeFolder: (owner: string, id: string) =>
        id === OLD ? Promise.reject(new Error("storage down")) : base.removeFolder(owner, id),
    };
    const deleted = await expireIncomingRequests({
      incomingRequests,
      requestPhotoStorage: flaky,
      clock: { now: () => now },
    });
    expect(deleted).toBe(1);
    expect(store.incomingRequests.map((r) => r.id)).toEqual([OLD]);
  });
});
