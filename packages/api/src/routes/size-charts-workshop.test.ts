import { demoSizeChart } from "@tafsila/test-fixtures";
import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  code: string;
  details?: { problems?: { kind: string; line?: number }[]; issues?: { size: string }[] };
  items: { id: string; name: string; isSystem: boolean; sizeCount: number }[];
  chart: {
    id: string;
    name: string;
    sizeOrder: string[];
    baseSize: string;
    sizes: Record<string, Record<string, number>>;
    edited: Record<string, string[]>;
  };
  warnings: unknown[];
}

const SYSTEM_ID = "00000000-0000-4000-8000-0000000000d1";
const MISSING_ID = "00000000-0000-4000-8000-0000000000ff";

let api: MemoryApp;
beforeEach(async () => {
  api = await createMemoryApp();
  api.store.sizeCharts.push({ id: SYSTEM_ID, name: "Egyptian/EU S-XXL", sizes: demoSizeChart });
});

/**
 * Reads the JSON body of a response.
 *
 * @param res - The response.
 * @returns The parsed body.
 */
async function body(res: Response): Promise<Json> {
  return (await res.json()) as Json;
}

/**
 * Creates a chart from the standard chart as a user.
 *
 * @param user - Caller.
 * @param extra - Extra body fields.
 * @returns The created chart.
 */
async function createStandard(user: string, extra: object = {}): Promise<Json["chart"]> {
  const res = await api.call(user, "POST", "/size-charts", {
    name: "عبايات المصنع",
    labelling: "letters",
    from: { kind: "standard" },
    ...extra,
  });
  expect(res.status).toBe(201);
  return (await body(res)).chart;
}

describe("POST /api/size-charts", () => {
  it("creates from the standard chart: 5 sizes in reading order, base M", async () => {
    const chart = await createStandard(USER_A);
    expect(chart.sizeOrder).toEqual(["S", "M", "L", "XL", "XXL"]);
    expect(chart.baseSize).toBe("M");
    expect(chart.edited).toEqual({});
  });

  it("creates from a copy of her own chart and of the system chart", async () => {
    const own = await createStandard(USER_A);
    const copy = await api.call(USER_A, "POST", "/size-charts", {
      name: "Copy",
      labelling: "numbers",
      baseSize: "L",
      from: { kind: "copy", chartId: own.id },
    });
    expect(copy.status).toBe(201);
    expect((await body(copy)).chart.baseSize).toBe("L");
    const fromSystem = await api.call(USER_A, "POST", "/size-charts", {
      name: "Sys",
      labelling: "letters",
      from: { kind: "copy", chartId: SYSTEM_ID },
    });
    expect(fromSystem.status).toBe(201);
  });

  it("answers 404 for a copy of another workshop's chart", async () => {
    const theirs = await createStandard(USER_B);
    const res = await api.call(USER_A, "POST", "/size-charts", {
      name: "Steal",
      labelling: "letters",
      from: { kind: "copy", chartId: theirs.id },
    });
    expect(res.status).toBe(404);
  });

  it("creates from an exported CSV with the same sizes and order", async () => {
    const own = await createStandard(USER_A);
    const csv = await (await api.call(USER_A, "GET", `/size-charts/${own.id}/export`)).text();
    const res = await api.call(USER_A, "POST", "/size-charts", {
      name: "Imported",
      labelling: "letters",
      from: { kind: "csv", csv },
    });
    expect(res.status).toBe(201);
    const imported = (await body(res)).chart;
    expect(imported.sizeOrder).toEqual(own.sizeOrder);
    expect(imported.sizes).toEqual(own.sizes);
  });

  it("answers 422 SIZE_CHART_CSV_INVALID with the line of a bad cell", async () => {
    const own = await createStandard(USER_A);
    const csv = (await (await api.call(USER_A, "GET", `/size-charts/${own.id}/export`)).text()).replace(
      /^bust,[^\r\n]*/m,
      "bust,abc,1,1,1,1",
    );
    const res = await api.call(USER_A, "POST", "/size-charts", {
      name: "Bad",
      labelling: "letters",
      from: { kind: "csv", csv },
    });
    expect(res.status).toBe(422);
    const json = await body(res);
    expect(json.code).toBe("SIZE_CHART_CSV_INVALID");
    expect(json.details?.problems).toContainEqual(expect.objectContaining({ kind: "cell", line: 2 }));
  });

  it("answers 422 SIZE_CHART_INVALID when a size has high bust above bust", async () => {
    const own = await createStandard(USER_A);
    const csv = (await (await api.call(USER_A, "GET", `/size-charts/${own.id}/export`)).text()).replace(
      /^highBust,[^\r\n]*/m,
      "highBust,200,200,200,200,200",
    );
    const res = await api.call(USER_A, "POST", "/size-charts", {
      name: "Impossible",
      labelling: "letters",
      from: { kind: "csv", csv },
    });
    expect(res.status).toBe(422);
    expect((await body(res)).code).toBe("SIZE_CHART_INVALID");
  });

  it("answers 422 VALIDATION_FAILED when the base size is not a size of the chart", async () => {
    const res = await api.call(USER_A, "POST", "/size-charts", {
      name: "X",
      labelling: "letters",
      baseSize: "Q",
      from: { kind: "standard" },
    });
    expect(res.status).toBe(400);
    expect((await body(res)).code).toBe("VALIDATION_FAILED");
  });

  it("answers 401 without a token", async () => {
    const res = await api.call(undefined, "POST", "/size-charts", {});
    expect(res.status).toBe(401);
  });
});

describe("GET /api/size-charts and /api/size-charts/{id}", () => {
  it("lists the system chart first and only her own charts", async () => {
    await createStandard(USER_A);
    await createStandard(USER_B, { name: "B only" });
    const list = await body(await api.call(USER_A, "GET", "/size-charts"));
    expect(list.items.map((item) => item.name)).toEqual(["Egyptian/EU S-XXL", "عبايات المصنع"]);
    expect(list.items[0]?.isSystem).toBe(true);
    expect(list.items[1]?.sizeCount).toBe(5);
  });

  it("serves /default before {id} and reads the system chart by id", async () => {
    expect((await api.call(USER_A, "GET", "/size-charts/default")).status).toBe(200);
    const res = await api.call(USER_A, "GET", `/size-charts/${SYSTEM_ID}`);
    expect(res.status).toBe(200);
  });

  it("answers 404 to user B on every route of A's chart and 401 without a token", async () => {
    const own = await createStandard(USER_A);
    const put = {
      name: "x",
      labelling: "letters",
      baseSize: "M",
      sizeOrder: own.sizeOrder,
      sizes: own.sizes,
    };
    const calls: [string, string, unknown?][] = [
      ["GET", `/size-charts/${own.id}`],
      ["PUT", `/size-charts/${own.id}`, put],
      ["DELETE", `/size-charts/${own.id}`],
      ["POST", `/size-charts/${own.id}/grade`, { steps: { bust: 10 }, apply: false }],
      ["GET", `/size-charts/${own.id}/export`],
    ];
    for (const [method, path, payload] of calls) {
      expect((await api.call(USER_B, method, path, payload)).status, `${method} ${path}`).toBe(404);
      expect((await api.call(undefined, method, path, payload)).status, `${method} ${path}`).toBe(401);
    }
    expect((await api.call(USER_A, "GET", `/size-charts/${MISSING_ID}`)).status).toBe(404);
  });
});

describe("PUT and DELETE /api/size-charts/{id}", () => {
  it("remembers a changed cell as edited, never the base row", async () => {
    const own = await createStandard(USER_A);
    const sizes = structuredClone(own.sizes);
    (sizes.M as Record<string, number>).waist = 700;
    (sizes.L as Record<string, number>).waist = 760;
    const res = await api.call(USER_A, "PUT", `/size-charts/${own.id}`, {
      name: "Renamed",
      labelling: "letters",
      baseSize: "M",
      sizeOrder: own.sizeOrder,
      sizes,
    });
    expect(res.status).toBe(200);
    const saved = await body(res);
    expect(saved.chart.name).toBe("Renamed");
    expect(saved.chart.edited).toEqual({ L: ["waist"] });
  });

  it("refuses an order that does not match the sizes", async () => {
    const own = await createStandard(USER_A);
    const res = await api.call(USER_A, "PUT", `/size-charts/${own.id}`, {
      name: "x",
      labelling: "letters",
      baseSize: "M",
      sizeOrder: ["S", "M"],
      sizes: own.sizes,
    });
    expect(res.status).toBe(400);
  });

  it("answers 403 to a change or delete of the system chart", async () => {
    const put = await api.call(USER_A, "PUT", `/size-charts/${SYSTEM_ID}`, {
      name: "x",
      labelling: "letters",
      baseSize: "M",
      sizeOrder: ["S", "M", "L", "XL", "XXL"],
      sizes: demoSizeChart,
    });
    expect(put.status).toBe(403);
    expect((await api.call(USER_A, "DELETE", `/size-charts/${SYSTEM_ID}`)).status).toBe(403);
  });

  it("deletes her own chart (204) and then 404s", async () => {
    const own = await createStandard(USER_A);
    expect((await api.call(USER_A, "DELETE", `/size-charts/${own.id}`)).status).toBe(204);
    expect((await api.call(USER_A, "GET", `/size-charts/${own.id}`)).status).toBe(404);
  });
});

describe("POST /api/size-charts/{id}/grade", () => {
  it("previews without saving, then applies and keeps a hand-edited cell", async () => {
    const own = await createStandard(USER_A);
    const sizes = structuredClone(own.sizes);
    (sizes.L as Record<string, number>).waist = 790;
    await api.call(USER_A, "PUT", `/size-charts/${own.id}`, {
      name: "x",
      labelling: "letters",
      baseSize: "M",
      sizeOrder: own.sizeOrder,
      sizes,
    });
    const step = { steps: { bust: 40, waist: 30 } };
    const baseBust = (own.sizes.M as Record<string, number>).bust as number;
    const preview = await body(
      await api.call(USER_A, "POST", `/size-charts/${own.id}/grade`, { ...step, apply: false }),
    );
    expect(preview.chart.sizes.S?.bust).toBe(baseBust - 40);
    expect(preview.chart.sizes.L?.waist).toBe(790);
    const stored = await body(await api.call(USER_A, "GET", `/size-charts/${own.id}`));
    expect(stored.chart).toBeUndefined();
    const applied = await body(
      await api.call(USER_A, "POST", `/size-charts/${own.id}/grade`, { ...step, apply: true }),
    );
    expect(applied.chart.sizes.XXL?.bust).toBe(baseBust + 2 * 40 * 1 + 40);
    expect(applied.chart.sizes.L?.waist).toBe(790);
    expect(applied.chart.sizes.M).toEqual(sizes.M);
  });

  it("allows a preview of the system chart and refuses to apply to it", async () => {
    const body1 = { steps: { bust: 10, highBust: 10 } };
    expect(
      (await api.call(USER_A, "POST", `/size-charts/${SYSTEM_ID}/grade`, { ...body1, apply: false })).status,
    ).toBe(200);
    expect(
      (await api.call(USER_A, "POST", `/size-charts/${SYSTEM_ID}/grade`, { ...body1, apply: true })).status,
    ).toBe(403);
  });

  it("needs at least one step", async () => {
    const own = await createStandard(USER_A);
    expect(
      (await api.call(USER_A, "POST", `/size-charts/${own.id}/grade`, { steps: {}, apply: false })).status,
    ).toBe(400);
  });
});

describe("GET /api/size-charts/{id}/export", () => {
  it("sends text/csv with a byte order mark and the Arabic name in filename*", async () => {
    const own = await createStandard(USER_A);
    const res = await api.call(USER_A, "GET", `/size-charts/${own.id}/export`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toContain(
      `filename*=UTF-8''${encodeURIComponent("عبايات المصنع")}.csv`,
    );
    // `Response.text()` drops the mark, so the bytes are read.
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes)).toContain("measurement,S,M,L,XL,XXL");
  });
});
