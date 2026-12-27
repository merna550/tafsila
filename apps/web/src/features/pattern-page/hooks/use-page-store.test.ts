import { describe, expect, it } from "vitest";
import type { PatternOptionsValue } from "@/features/pattern-options";
import { usePageStore } from "./use-page-store";

describe("page store replace", () => {
  it("makes restored options the baseline and records the base version", () => {
    const first = { easeProfile: "regular" } as PatternOptionsValue;
    const restored = { easeProfile: "loose" } as PatternOptionsValue;
    usePageStore.getState().load("d1", first, null);
    usePageStore.getState().replace(restored, { id: "v3", versionNo: 3, inputHash: "h" });
    const state = usePageStore.getState();
    expect(state.options).toBe(restored);
    expect(state.baseline).toBe(restored);
    expect(state.baseVersion).toEqual({ id: "v3", versionNo: 3, inputHash: "h" });
    expect(state.designId).toBe("d1");
  });
});

describe("page store request", () => {
  const saved = { easeProfile: "regular", measurementSetId: "a" } as PatternOptionsValue;
  const asked = { easeProfile: "loose", measurementSetId: "b" } as PatternOptionsValue;
  const applied = { key: "k1", baseline: saved, setNotFound: false };
  const reset = (): void => usePageStore.setState({ designId: null, options: null, requestKey: null });

  it("replaces the options of a design already in memory when the key is new, and keeps the saved baseline", () => {
    reset();
    usePageStore.getState().load("d2", saved, null);
    usePageStore.getState().load("d2", asked, null, applied);
    const state = usePageStore.getState();
    expect(state.options).toBe(asked);
    expect(state.baseline).toBe(saved);
    expect(state.requestKey).toBe("k1");
  });

  it("keeps the edits when the same key arrives again, and applies it again after clearRequest", () => {
    reset();
    usePageStore.getState().load("d2", asked, null, applied);
    const edited = { ...asked, easeProfile: "fitted" } as PatternOptionsValue;
    usePageStore.getState().setOptions(edited);
    usePageStore.getState().load("d2", asked, null, applied);
    expect(usePageStore.getState().options).toBe(edited);
    usePageStore.getState().clearRequest();
    usePageStore.getState().load("d2", asked, null, applied);
    expect(usePageStore.getState().options).toBe(asked);
  });

  it("keeps today's behaviour without a request", () => {
    reset();
    usePageStore.getState().load("d3", saved, null);
    usePageStore.getState().load("d3", asked, null);
    expect(usePageStore.getState().options).toBe(saved);
  });

  it("drops the not-found notice once the set is changed by hand", () => {
    reset();
    usePageStore.getState().load("d4", saved, null, { ...applied, setNotFound: true });
    expect(usePageStore.getState().setNotFound).toBe(true);
    usePageStore.getState().setOptions({ ...saved, measurementSetId: "c" });
    expect(usePageStore.getState().setNotFound).toBe(false);
  });
});
