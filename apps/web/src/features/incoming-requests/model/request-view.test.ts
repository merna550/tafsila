import type { IncomingRequest } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { requestAge, requestTags } from "./request-view";

const NOW = new Date("2026-12-18T12:00:00.000Z");
const BASE: IncomingRequest = {
  id: "00000000-0000-4000-8000-0000000000f1",
  name: "Mona",
  phone: "+201001234567",
  piece: "Abaya",
  note: null,
  neededBy: null,
  measurements: null,
  status: "new",
  createdAt: "2026-12-18T11:59:30.000Z",
  photos: [],
};

describe("requestAge", () => {
  it.each([
    ["2026-12-18T11:59:30.000Z", { unit: "now" }],
    ["2026-12-18T11:15:00.000Z", { unit: "minutes", count: 45 }],
    ["2026-12-18T10:00:00.000Z", { unit: "hours", count: 2 }],
    ["2026-12-15T12:00:00.000Z", { unit: "days", count: 3 }],
    ["2026-12-19T12:00:00.000Z", { unit: "now" }],
  ])("%s is %j", (createdAt, expected) => {
    expect(requestAge(createdAt, NOW)).toEqual(expected);
  });
});

describe("requestTags", () => {
  it("has no tag when nothing came with the request", () => {
    expect(requestTags(BASE)).toEqual([]);
  });

  it("lists photos, measurements and the needed-by date in that order, only for data that is present", () => {
    const request: IncomingRequest = {
      ...BASE,
      photos: [{ index: 0, signedUrl: "https://read.test/0" }],
      measurements: { bust: 900 },
      neededBy: "2027-01-10",
    };
    expect(requestTags(request)).toEqual([
      { kind: "photos", count: 1 },
      { kind: "measurements" },
      { kind: "neededBy", date: "2027-01-10" },
    ]);
  });
});
