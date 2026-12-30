import { squareDocument } from "@tafsila/test-fixtures";
import type { PatternDocument } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { AppError } from "./errors";
import {
  assertSameOrigin,
  AUTO_VERSION_INTERVAL_MS,
  AUTO_VERSIONS_KEPT,
  decideKeep,
  decideReplace,
  MANUAL_VERSIONS_MAX,
  prepareDocument,
  shouldSnapshot,
  versionsToPrune,
  type NewestVersion,
  type StoredState,
} from "./pattern-document";

const engine = (detached: boolean, versionId = "v1"): PatternDocument["origin"] => ({
  kind: "engine",
  versionId,
  engineVersion: "1",
  createdFrom: "hash",
  detached,
});

/**
 * Runs a rule and returns the refusal.
 *
 * @param rule - The rule.
 * @returns The error it threw.
 */
function refusal(rule: () => unknown): AppError {
  try {
    rule();
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error("not refused");
}

describe("prepareDocument", () => {
  it("trims the title and copies title and category", () => {
    const prepared = prepareDocument({ ...squareDocument, title: "  Square ", category: "dress" });
    expect(prepared).toMatchObject({ title: "Square", category: "dress", document: { title: "Square" } });
    expect(prepareDocument(squareDocument).category).toBeNull();
  });

  it.each([
    ["title", { title: "  " }, "TITLE_LENGTH"],
    ["title", { title: "x".repeat(121) }, "TITLE_LENGTH"],
    ["title", { title: "a\0b" }, "TEXT_NOT_STORABLE"],
    ["layers.0.name", { layers: [{ ...squareDocument.layers[0], name: "a\ud800" }] }, "TEXT_NOT_STORABLE"],
    ["schemaVersion", { schemaVersion: 0 }, "DOCUMENT_VERSION_UNKNOWN"],
  ])("refuses a bad %s", (path, change, code) => {
    const error = refusal(() => prepareDocument({ ...squareDocument, ...change }));
    expect(error.code).toBe("PATTERN_DOCUMENT_INVALID");
    expect(error.details?.fields).toEqual({ [path]: code });
  });

  it("accepts whole surrogate pairs", () => {
    expect(prepareDocument({ ...squareDocument, title: "\u{1F457}" }).title).toBe("\u{1F457}");
  });

  it("names at most 20 problems", () => {
    const layers = Array.from({ length: 30 }, () => ({ id: "" }));
    const error = refusal(() => prepareDocument({ ...squareDocument, layers }));
    expect(Object.keys(error.details?.fields ?? {})).toHaveLength(20);
  });

  it("refuses floods of items before checking each of them", () => {
    const [piece] = squareDocument.pieces;
    const deep = JSON.parse(`${"[".repeat(100_000)}${"]".repeat(100_000)}`) as unknown;
    for (const pieces of [Array(490_000).fill(0), [{ ...piece, nodes: Array(300_000).fill({}) }], deep]) {
      const error = refusal(() => prepareDocument({ ...squareDocument, pieces }));
      expect(error.details?.fields).toEqual({ document: "TOO_MANY_ITEMS" });
    }
  });

  it("tells a newer format apart", () => {
    expect(refusal(() => prepareDocument({ ...squareDocument, schemaVersion: 3 })).code).toBe(
      "PATTERN_DOCUMENT_TOO_NEW",
    );
  });
});

describe("assertSameOrigin", () => {
  it("lets an engine document become detached and never attached again", () => {
    expect(() => assertSameOrigin(engine(false), engine(true))).not.toThrow();
    expect(() => assertSameOrigin(engine(true), engine(true))).not.toThrow();
    expect(refusal(() => assertSameOrigin(engine(true), engine(false))).code).toBe(
      "PATTERN_DOCUMENT_ORIGIN_LOCKED",
    );
  });

  it("lets a restore attach it again, because the version was attached", () => {
    expect(() => assertSameOrigin(engine(true), engine(false), true)).not.toThrow();
  });

  it.each([
    [engine(false), engine(false, "v2")],
    [engine(false), { kind: "blank" }],
    [{ kind: "blank" }, engine(true)],
    [
      { kind: "import", fileType: "svg", scale: 1 },
      { kind: "import", fileType: "svg", scale: 2 },
    ],
  ] as const)("refuses any other change (%#)", (stored, sent) => {
    for (const restoring of [false, true])
      expect(refusal(() => assertSameOrigin(stored, sent, restoring)).code).toBe(
        "PATTERN_DOCUMENT_ORIGIN_LOCKED",
      );
  });
});

const start = new Date("2026-12-29T10:00:00Z");
const later = (ms: number): Date => new Date(start.getTime() + ms);
const newest: NewestVersion = { kind: "auto", createdAt: start, sameAsStored: false };

describe("shouldSnapshot", () => {
  it("waits 10 minutes after the newest version", () => {
    expect(shouldSnapshot(newest, later(AUTO_VERSION_INTERVAL_MS - 1000), false)).toBe(false);
    expect(shouldSnapshot(newest, later(AUTO_VERSION_INTERVAL_MS), false)).toBe(true);
  });

  it("does not wait for a restore, and never keeps the same state twice", () => {
    expect(shouldSnapshot(newest, start, true)).toBe(true);
    expect(shouldSnapshot({ ...newest, sameAsStored: true }, later(1e9), true)).toBe(false);
    expect(shouldSnapshot(undefined, start, false)).toBe(true);
  });
});

describe("decideReplace", () => {
  const stored: StoredState = { revision: 3, origin: { kind: "blank" }, sameAsSent: false, newest };
  const next = { ...prepareDocument(squareDocument), now: start };

  it("answers an equal document with success at any revision", () => {
    expect(decideReplace({ ...stored, sameAsSent: true }, { ...next, baseRevision: 1 })).toBe("unchanged");
  });

  it("refuses an old revision before anything else", () => {
    const changed = { ...stored, origin: engine(false) };
    expect(refusal(() => decideReplace(changed, { ...next, baseRevision: 2 })).code).toBe(
      "PATTERN_DOCUMENT_CONFLICT",
    );
    expect(refusal(() => decideReplace(changed, { ...next, baseRevision: 3 })).code).toBe(
      "PATTERN_DOCUMENT_ORIGIN_LOCKED",
    );
  });

  it("replaces, and keeps the current state first when it is due", () => {
    expect(decideReplace(stored, { ...next, baseRevision: 3 })).toBe("replace");
    expect(decideReplace(stored, { ...next, baseRevision: 3, restoredVersionId: "x" })).toBe(
      "snapshot-and-replace",
    );
  });
});

describe("decideKeep", () => {
  const stored = { revision: 3, newest, manualCount: 0 };

  it("adds a version, or reuses the newest manual one with the same state", () => {
    expect(decideKeep(stored, 3)).toBe("add");
    expect(decideKeep({ ...stored, newest: { ...newest, sameAsStored: true } }, 3)).toBe("add");
    const kept = { ...newest, kind: "manual" as const, sameAsStored: true };
    expect(decideKeep({ ...stored, newest: kept, manualCount: MANUAL_VERSIONS_MAX }, 3)).toBe("reuse");
  });

  it("refuses an old revision and a version above the limit", () => {
    expect(refusal(() => decideKeep(stored, 2)).code).toBe("PATTERN_DOCUMENT_CONFLICT");
    expect(refusal(() => decideKeep({ ...stored, manualCount: MANUAL_VERSIONS_MAX }, 3)).code).toBe(
      "PATTERN_DOCUMENT_VERSION_LIMIT",
    );
  });
});

describe("versionsToPrune", () => {
  const ids = Array.from({ length: AUTO_VERSIONS_KEPT + 1 }, (_, i) => `v${AUTO_VERSIONS_KEPT + 1 - i}`);

  it("deletes the oldest above the limit", () => {
    expect(versionsToPrune(ids.slice(1))).toEqual([]);
    expect(versionsToPrune(ids)).toEqual(["v1"]);
  });

  it("keeps the version being restored in place of the next oldest", () => {
    expect(versionsToPrune(ids, "v1")).toEqual(["v2"]);
    expect(versionsToPrune(ids, "v9")).toEqual(["v1"]);
  });
});
