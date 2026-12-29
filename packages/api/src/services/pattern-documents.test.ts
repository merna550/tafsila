import type { PatternDocument } from "@tafsila/schemas";
import { squareDocument } from "@tafsila/test-fixtures";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createMemoryDesignRepository } from "../adapters/memory/design-repository";
import { createMemoryStore } from "../adapters/memory/memory-store";
import { createMemoryPatternDocumentRepository } from "../adapters/memory/pattern-document-repository";
import { createMemoryPatternVersionRepository } from "../adapters/memory/pattern-version-repository";
import { AUTO_VERSIONS_KEPT } from "../domain/pattern-document";
import { authFor, USER_A } from "../test-support/memory-app";
import {
  keepPatternDocumentVersion,
  listPatternDocumentVersions,
  restorePatternDocumentVersion,
} from "./pattern-document-versions";
import { createPatternDocument, getPatternDocument, savePatternDocument } from "./pattern-documents";

const ctx = authFor(USER_A);
const MINUTE = 60_000;

/**
 * The square with another title, so states can be told apart.
 *
 * @param title - The title.
 * @returns The document.
 */
const titled = (title: string): PatternDocument => ({ ...squareDocument, title });

/**
 * The use cases on an empty memory database with a clock the test moves.
 *
 * @returns Dependencies and a function that moves the clock.
 */
function setup() {
  const store = createMemoryStore();
  let time = Date.parse("2026-12-29T10:00:00Z");
  return {
    deps: {
      patternDocuments: createMemoryPatternDocumentRepository(store),
      versions: createMemoryPatternVersionRepository(store),
      designs: createMemoryDesignRepository(store),
      clock: { now: () => new Date(time) },
    },
    pass: (minutes: number) => {
      time += minutes * MINUTE;
    },
  };
}

describe("versions of a pattern document", () => {
  it("restores the first state and then the state before it", async () => {
    const { deps } = setup();
    const { id } = await createPatternDocument(deps, ctx, { document: titled("first") });
    await savePatternDocument(deps, ctx, id, { document: titled("second"), baseRevision: 1 });
    const [first] = await listPatternDocumentVersions(deps, ctx, id);
    const restored = await restorePatternDocumentVersion(
      deps,
      ctx,
      { id, versionId: first!.id },
      { baseRevision: 2 },
    );
    expect(restored).toMatchObject({ title: "first", revision: 3 });
    const [before] = await listPatternDocumentVersions(deps, ctx, id);
    expect(before?.kind).toBe("auto");
    const back = await restorePatternDocumentVersion(
      deps,
      ctx,
      { id, versionId: before!.id },
      { baseRevision: 3 },
    );
    expect(back).toMatchObject({ title: "second", revision: 4 });
  });

  it("can repeat a restore whose answer was lost, even of the oldest automatic version", async () => {
    const { deps, pass } = setup();
    const { id } = await createPatternDocument(deps, ctx, { document: titled("0") });
    for (let n = 1; n <= AUTO_VERSIONS_KEPT + 1; n += 1) {
      pass(10);
      await savePatternDocument(deps, ctx, id, { document: titled(String(n)), baseRevision: n });
    }
    const autos = (await listPatternDocumentVersions(deps, ctx, id)).filter((v) => v.kind === "auto");
    expect(autos).toHaveLength(AUTO_VERSIONS_KEPT);
    const oldest = autos.at(-1)!;
    const baseRevision = AUTO_VERSIONS_KEPT + 2;
    const once = await restorePatternDocumentVersion(
      deps,
      ctx,
      { id, versionId: oldest.id },
      { baseRevision },
    );
    const twice = await restorePatternDocumentVersion(
      deps,
      ctx,
      { id, versionId: oldest.id },
      { baseRevision },
    );
    expect(twice).toEqual(once);
  });

  it("holds its rules over random saves, kept versions and restores", async () => {
    const step = fc.oneof(
      fc.record({ kind: fc.constant("save" as const), title: fc.constantFrom("a", "b", "c", "d") }),
      fc.record({ kind: fc.constant("keep" as const) }),
      fc.record({ kind: fc.constant("restore" as const), pick: fc.nat(40) }),
    );
    const timed = fc.tuple(step, fc.constantFrom(0, 5, 10));
    await fc.assert(
      fc.asyncProperty(fc.array(timed, { minLength: 1, maxLength: 60 }), async (steps) => {
        const { deps, pass } = setup();
        const { id } = await createPatternDocument(deps, ctx, { document: titled("start") });
        const numbers = new Map<string, number>();
        let { revision, title } = await getPatternDocument(deps, ctx, id);
        for (const [action, minutes] of steps) {
          pass(minutes);
          const before = await listPatternDocumentVersions(deps, ctx, id);
          if (action.kind === "save")
            await savePatternDocument(deps, ctx, id, {
              document: titled(action.title),
              baseRevision: revision,
            });
          else if (action.kind === "keep")
            await keepPatternDocumentVersion(deps, ctx, id, { baseRevision: revision });
          else
            await restorePatternDocumentVersion(
              deps,
              ctx,
              { id, versionId: before[action.pick % before.length]!.id },
              {
                baseRevision: revision,
              },
            );
          const now = await getPatternDocument(deps, ctx, id);
          expect(now.revision).toBe(revision + (now.title === title ? 0 : 1));
          ({ revision, title } = now);
          const versions = await listPatternDocumentVersions(deps, ctx, id);
          for (const v of versions) {
            expect(numbers.get(v.id) ?? v.versionNo).toBe(v.versionNo);
            numbers.set(v.id, v.versionNo);
          }
          expect(versions.filter((v) => v.kind === "auto").length).toBeLessThanOrEqual(AUTO_VERSIONS_KEPT);
          expect(versions.at(-1)).toMatchObject({ kind: "start", versionNo: 1 });
        }
        expect(new Set(numbers.values()).size).toBe(numbers.size);
        const first = (await listPatternDocumentVersions(deps, ctx, id)).at(-1)!;
        const stored = await deps.patternDocuments.getVersion(ctx, id, first.id);
        expect(stored?.document).toEqual(titled("start"));
      }),
      { numRuns: 60 },
    );
  });
});
