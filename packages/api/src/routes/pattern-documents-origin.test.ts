import type { PatternDocument } from "@tafsila/schemas";
import { squareDocument } from "@tafsila/test-fixtures";
import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** Issue #551: files she imported are listed apart from her other drawings. */
const BASE = "/pattern-documents";
const IMPORTED: PatternDocument = {
  ...squareDocument,
  title: "skirt.svg",
  origin: { kind: "import", fileType: "svg", scale: 1 },
};
let api: MemoryApp;
beforeEach(async () => {
  api = await createMemoryApp();
  for (const document of [squareDocument, IMPORTED])
    expect((await api.call(USER_A, "POST", BASE, { document })).status).toBe(201);
});

/**
 * Asks for the list.
 *
 * @param user - Who asks.
 * @param originKind - The filter.
 * @returns Status and body.
 */
async function list(user: typeof USER_A, originKind: string): Promise<[number, unknown]> {
  const res = await api.call(user, "GET", `${BASE}?originKind=${originKind}`);
  return [res.status, await res.json()];
}

describe("pattern documents by origin", () => {
  it("lists only the imported files, with their number of pieces", async () => {
    const [status, page] = await list(USER_A, "import");
    expect(status).toBe(200);
    expect(page).toMatchObject({
      total: 1,
      items: [{ title: "skirt.svg", originKind: "import", pieceCount: 1 }],
    });
  });

  it("never lists the files of another user", async () => {
    expect(await list(USER_B, "import")).toMatchObject([200, { total: 0, items: [] }]);
  });

  it("refuses an unknown origin", async () => {
    expect(await list(USER_A, "virus")).toMatchObject([400, { code: "VALIDATION_FAILED" }]);
  });

  it("does not let a save change the scale the file was read with", async () => {
    const [, page] = await list(USER_A, "import");
    const [{ id }] = (page as { items: [{ id: string }] }).items;
    const document = { ...IMPORTED, origin: { ...IMPORTED.origin, scale: 2 } };
    const res = await api.call(USER_A, "PUT", `${BASE}/${id}`, { document, baseRevision: 1 });
    expect([res.status, await res.json()]).toMatchObject([422, { code: "PATTERN_DOCUMENT_ORIGIN_LOCKED" }]);
  });
});
