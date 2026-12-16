import { demoSizeChart } from "@tafsila/test-fixtures";
import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  code?: string;
  id: string;
  clientId: string | null;
  label: string;
  sizeLabel: string | null;
  measurements: Record<string, number>;
  details?: { fields?: Record<string, string> };
}

const SYSTEM_ID = "00000000-0000-4000-8000-0000000000d1";
const MISSING_ID = "00000000-0000-4000-8000-0000000000ff";

let api: MemoryApp;
beforeEach(async () => {
  api = await createMemoryApp();
  api.store.sizeCharts.push({ id: SYSTEM_ID, name: "Egyptian/EU S-XXL", sizes: demoSizeChart });
});

/**
 * Creates a chart of the standard sizes for a user.
 *
 * @param user - Caller.
 * @returns The chart id.
 */
async function createChart(user: string): Promise<string> {
  const res = await api.call(user, "POST", "/size-charts", {
    name: "Abayas",
    labelling: "letters",
    from: { kind: "standard" },
  });
  return ((await res.json()) as { chart: { id: string } }).chart.id;
}

/**
 * Calls POST /measurements/from-chart.
 *
 * @param user - Caller.
 * @param body - Request body.
 * @returns The response.
 */
function fromChart(user: string, body: object): Promise<Response> {
  return api.call(user, "POST", "/measurements/from-chart", body);
}

describe("POST /api/measurements/from-chart", () => {
  it("creates a set equal to the chart row, labelled by chart and size", async () => {
    const chartId = await createChart(USER_A);
    const res = await fromChart(USER_A, { chartId, size: "M", overrides: {} });
    expect(res.status).toBe(201);
    const set = (await res.json()) as Json;
    expect(set.label).toBe("Abayas · M");
    expect(set.sizeLabel).toBe("M");
    expect(set.measurements).toEqual(demoSizeChart.M);
  });

  it("applies one override on top of the row (millimetres, as the chart stores them)", async () => {
    const chartId = await createChart(USER_A);
    const res = await fromChart(USER_A, { chartId, size: "L", overrides: { waistToFloor: 1100 } });
    expect(res.status).toBe(201);
    const set = (await res.json()) as Json;
    expect(set.measurements).toEqual({ ...demoSizeChart.L, waistToFloor: 1100 });
  });

  it("may read the standard chart", async () => {
    const res = await fromChart(USER_A, { chartId: SYSTEM_ID, size: "S" });
    expect(res.status).toBe(201);
  });

  it("rejects an override that breaks an engine rule and stores nothing", async () => {
    const chartId = await createChart(USER_A);
    const res = await fromChart(USER_A, { chartId, size: "M", overrides: { waistToKnee: 1300 } });
    expect(res.status).toBe(422);
    const error = (await res.json()) as Json;
    expect(error.code).toBe("MEASUREMENTS_INVALID");
    expect(error.details?.fields?.waistToKnee).toBeTruthy();
    const list = (await (await api.call(USER_A, "GET", "/measurements")).json()) as { items: unknown[] };
    expect(list.items).toHaveLength(0);
  });

  it("rejects more than one override and an unknown measurement", async () => {
    const chartId = await createChart(USER_A);
    const two = await fromChart(USER_A, { chartId, size: "M", overrides: { waist: 700, hip: 950 } });
    expect(two.status).toBeGreaterThanOrEqual(400);
    expect(((await two.json()) as Json).code).toBe("VALIDATION_FAILED");
    const unknown = await fromChart(USER_A, { chartId, size: "M", overrides: { shoeSize: 400 } });
    expect(((await unknown.json()) as Json).code).toBe("VALIDATION_FAILED");
  });

  it("answers 404 for an unknown size, a missing chart and another workshop's chart", async () => {
    const chartId = await createChart(USER_A);
    expect((await fromChart(USER_A, { chartId, size: "XXXL" })).status).toBe(404);
    expect((await fromChart(USER_A, { chartId: MISSING_ID, size: "M" })).status).toBe(404);
    expect((await fromChart(USER_B, { chartId, size: "M" })).status).toBe(404);
  });

  it("answers 404 for a client of another workshop", async () => {
    const chartId = await createChart(USER_A);
    const client = await api.call(USER_B, "POST", "/clients", { name: "Mona" });
    const { id } = (await client.json()) as { id: string };
    expect((await fromChart(USER_A, { chartId, size: "M", clientId: id })).status).toBe(404);
  });

  it("links the set to her own client", async () => {
    const chartId = await createChart(USER_A);
    const client = await api.call(USER_A, "POST", "/clients", { name: "Salma" });
    const { id } = (await client.json()) as { id: string };
    const set = (await (await fromChart(USER_A, { chartId, size: "M", clientId: id })).json()) as Json;
    expect(set.clientId).toBe(id);
  });

  it("needs a signed-in caller", async () => {
    const res = await api.app.request("/api/measurements/from-chart", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chartId: SYSTEM_ID, size: "M" }),
    });
    expect(res.status).toBe(401);
  });
});
