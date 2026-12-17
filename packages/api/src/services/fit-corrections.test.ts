import { seedDress, sizeM } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { createMemoryClientRepository } from "../adapters/memory/client-repository";
import { createMemoryDesignRepository } from "../adapters/memory/design-repository";
import { createMemoryFitCorrectionRepository } from "../adapters/memory/fit-correction-repository";
import { createMemoryMeasurementSetRepository } from "../adapters/memory/measurement-set-repository";
import { createMemoryStore } from "../adapters/memory/memory-store";
import { createMemoryOrderRepository } from "../adapters/memory/order-repository";
import { createMemoryPatternVersionRepository } from "../adapters/memory/pattern-version-repository";
import { createMemoryPhotoStorage } from "../adapters/memory/photo-storage";
import { authFor, USER_A } from "../test-support/memory-app";
import { applyFitCorrections, replaceFitCorrections } from "./fit-corrections";
import { createFitPhotoUpload } from "./fit-photos";
import { savePatternVersion } from "./save-pattern-version";

const a = authFor(USER_A);
const WAIST = { corrections: [{ measurementKey: "waist", deltaMm: -20 }] };
const BUST = { corrections: [{ measurementKey: "bust", deltaMm: 10 }] };

/**
 * Memory dependencies with an order linked to a saved pattern; `hooks.afterLock` runs inside every apply.
 *
 * @param hooks - Test hooks of the fit repository.
 * @returns The dependencies, the store and the order id.
 */
async function setup(hooks: { afterLock?: () => void } = {}) {
  const store = createMemoryStore();
  const base = {
    designs: createMemoryDesignRepository(store),
    measurementSets: createMemoryMeasurementSetRepository(store),
    clients: createMemoryClientRepository(store),
    versions: createMemoryPatternVersionRepository(store),
  };
  const deps = {
    ...base,
    orders: createMemoryOrderRepository(store),
    fitCorrections: createMemoryFitCorrectionRepository(store, {}, hooks),
    orderPhotoStorage: createMemoryPhotoStorage(),
    clock: { now: () => new Date(Date.UTC(2026, 11, 17, 10)) },
    analytics: { capture: () => undefined },
  };
  const client = await deps.clients.create(a, { name: "Nora" });
  const set = await deps.measurementSets.create(a, { clientId: client.id, label: "M", measurements: sizeM });
  const design = await deps.designs.create(a, { category: "dress", title: "d" });
  const saved = await savePatternVersion(deps, a, design.id, {
    spec: seedDress,
    measurementSetId: set.id,
    easeProfile: "regular",
    options: {
      fabricWidthMm: 1400,
      seamAllowance: {
        defaultsMm: { side: 15, neckline: 10, armhole: 10, hem: 30, other: 15 },
        perEdgeMm: {},
      },
    },
  });
  const order = await deps.orders.create(a, {
    clientId: client.id,
    title: "t",
    designId: design.id,
    patternVersionId: saved.result.version.id,
    measurementSetId: set.id,
  } as never);
  return { deps, store, orderId: order.id, designId: design.id };
}

describe("apply against concurrent changes", () => {
  it("refuses with FIT_CORRECTIONS_CHANGED when the pending list was replaced after it was read", async () => {
    let race = (): void => undefined;
    const { deps, store, orderId } = await setup({ afterLock: () => race() });
    await replaceFitCorrections(deps, a, orderId, WAIST);
    race = () => {
      race = () => undefined;
      void deps.fitCorrections.replacePending(a, orderId, BUST.corrections);
    };
    await expect(applyFitCorrections(deps, a, orderId, { updateClient: true })).rejects.toMatchObject({
      code: "FIT_CORRECTIONS_CHANGED",
    });
    expect(store.versions).toHaveLength(1);
    expect(store.sets).toHaveLength(1);
  });

  it("creates one version when two applies run at once", async () => {
    const { deps, store, orderId } = await setup();
    await replaceFitCorrections(deps, a, orderId, WAIST);
    const results = await Promise.allSettled([
      applyFitCorrections(deps, a, orderId, { updateClient: true }),
      applyFitCorrections(deps, a, orderId, { updateClient: true }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(store.versions).toHaveLength(2);
    expect(store.sets).toHaveLength(2);
  });
});

describe("fitting photos use the order's owner", () => {
  it("builds the path from the owner the repository reports, not from the caller", async () => {
    const { deps, orderId } = await setup();
    const other = "cccccccc-0000-4000-8000-00000000000c";
    const fitCorrections = {
      ...deps.fitCorrections,
      getPhotoPaths: () => Promise.resolve({ ownerId: other, paths: {} }),
    };
    const up = await createFitPhotoUpload({ ...deps, fitCorrections }, a, orderId, {
      slot: "front",
      contentType: "image/jpeg",
      sizeBytes: 100,
    });
    expect(up.path).toBe(`${other}/${orderId}/fit/front.jpg`);
  });

  it("keeps the old object when recording the new path fails", async () => {
    const { deps, orderId } = await setup();
    const removed: string[] = [];
    const fitCorrections = {
      ...deps.fitCorrections,
      getPhotoPaths: () =>
        Promise.resolve({ ownerId: USER_A, paths: { front: `${USER_A}/${orderId}/fit/front.png` } }),
      setPhotoPath: () => Promise.resolve(false),
    };
    const orderPhotoStorage = {
      ...deps.orderPhotoStorage,
      remove: (paths: readonly string[]) => {
        removed.push(...paths);
        return Promise.resolve();
      },
    };
    await expect(
      createFitPhotoUpload({ ...deps, fitCorrections, orderPhotoStorage }, a, orderId, {
        slot: "front",
        contentType: "image/jpeg",
        sizeBytes: 100,
      }),
    ).rejects.toThrow();
    expect(removed).toEqual([]);
  });
});
