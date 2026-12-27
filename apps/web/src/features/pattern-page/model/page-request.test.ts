import type { MeasurementSet } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { defaultPatternOptions } from "@/features/pattern-options";
import { applyRequest, parsePageRequest, patternHref, requestKey } from "./page-request";

const C = "00000000-0000-4000-8000-000000000001";
const S = "00000000-0000-4000-8000-000000000002";
const sets = (...ids: string[]) => ids.map((id) => ({ id }) as MeasurementSet);

describe("parsePageRequest", () => {
  it("reads a full valid request", () => {
    const raw = { clientId: C, setId: S, ease: "loose", seam: "side:15,hem:30" };
    expect(parsePageRequest(raw)).toEqual({
      clientId: C,
      setId: S,
      ease: "loose",
      seam: { side: 15, hem: 30 },
    });
  });

  it("drops each bad part alone", () => {
    expect(parsePageRequest({ clientId: "nope", ease: "huge" })).toEqual({});
    expect(parsePageRequest({ clientId: C, setId: "nope", ease: "loose" })).toEqual({
      clientId: C,
      ease: "loose",
    });
  });

  it("drops a set that comes without a client", () => {
    expect(parsePageRequest({ setId: S })).toEqual({});
  });

  it("keeps only the valid seam pairs", () => {
    const raw = { seam: "hem:51,side:-1,foo:10,neckline:abc,armhole:10,other:0" };
    expect(parsePageRequest(raw).seam).toEqual({ armhole: 10, other: 0 });
    expect(parsePageRequest({ seam: "hem:51" }).seam).toBeUndefined();
  });

  it("takes the first of a repeated parameter", () => {
    expect(parsePageRequest({ clientId: [C, "x"], ease: ["fitted", "loose"] })).toEqual({
      clientId: C,
      ease: "fitted",
    });
  });
});

describe("patternHref", () => {
  it("round-trips through parsePageRequest", () => {
    const request = { clientId: C, setId: S, ease: "loose", seam: { side: 15, hem: 30 } } as const;
    const href = patternHref("d1", request);
    expect(href).toBe(`/designs/d1/pattern?clientId=${C}&setId=${S}&ease=loose&seam=side:15,hem:30`);
    const query = Object.fromEntries(new URL(href, "https://x.test").searchParams);
    expect(parsePageRequest(query)).toEqual(request);
  });

  it("has no query for an empty request", () => {
    expect(patternHref("d1")).toBe("/designs/d1/pattern");
  });
});

describe("requestKey", () => {
  it("is null when only the client is named, and set otherwise", () => {
    expect(requestKey({ clientId: C })).toBeNull();
    expect(requestKey({ clientId: C, setId: S })).not.toBeNull();
  });
});

describe("applyRequest", () => {
  const base = { ...defaultPatternOptions(), clientId: "A", measurementSetId: "setA" };

  it("uses the asked set of client B over a version saved for client A", () => {
    const result = applyRequest(base, { clientId: C, setId: "old" }, sets("new", "old"));
    expect(result.setFound).toBe(true);
    expect(result.options).toMatchObject({ clientId: C, measurementSetId: "old" });
  });

  it("falls back to her newest set when the id is not in her list", () => {
    const result = applyRequest(base, { clientId: C, setId: "foreign" }, sets("new", "old"));
    expect(result.setFound).toBe(false);
    expect(result.options).toMatchObject({ clientId: C, measurementSetId: "new" });
  });

  it("has no set when she has none", () => {
    const result = applyRequest(base, { clientId: C, setId: S }, []);
    expect(result).toMatchObject({ setFound: false, options: { measurementSetId: null } });
  });

  it("lays ease and seam over the saved ones and keeps the others", () => {
    const { options } = applyRequest(base, { ease: "loose", seam: { hem: 40 } }, []);
    expect(options.easeProfile).toBe("loose");
    expect(options.seamAllowanceMm.hem).toBe(40);
    expect(options.seamAllowanceMm.side).toBe(base.seamAllowanceMm.side);
    expect(options.measurementSetId).toBe("setA");
  });
});
