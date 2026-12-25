import { afterEach, describe, expect, it, vi } from "vitest";

/** Effects collected from the mocked `useEffect`. */
const effects: Array<() => (() => void) | void> = [];
vi.mock("react", () => ({ useEffect: (effect: () => (() => void) | void) => effects.push(effect) }));

describe("useBrandOnBody", () => {
  afterEach(() => {
    effects.length = 0;
    vi.unstubAllGlobals();
  });

  it("sets body[data-brand] while mounted and removes it on unmount", async () => {
    const body = { dataset: {} as Record<string, string | undefined> };
    vi.stubGlobal("document", { body });
    const { useBrandOnBody } = await import("./use-brand-on-body");
    useBrandOnBody();
    const cleanup = effects[0]?.();
    expect(body.dataset.brand).toBe("workshop");
    if (typeof cleanup === "function") cleanup();
    expect(body.dataset.brand).toBeUndefined();
  });
});
