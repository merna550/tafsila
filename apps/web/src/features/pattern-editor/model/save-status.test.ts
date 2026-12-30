import { describe, expect, it } from "vitest";
import type { AutosaveState } from "@/entities/pattern-document";
import { clientApiError } from "@/shared/api";
import { nextProblem, saveStatusOf, type SaveProblem } from "./save-status";

const refused = clientApiError("unknown");

describe("saveStatusOf", () => {
  it.each<[AutosaveState, string]>([
    [{ status: "saved" }, "saved"],
    [{ status: "saving" }, "saving"],
    [{ status: "pending" }, "unsaved"],
    [{ status: "failed", error: refused }, "failed"],
    [{ status: "retrying", code: "SERVICE_UNAVAILABLE" }, "failed"],
    [{ status: "retrying", code: "NETWORK_ERROR" }, "offline"],
    [{ status: "conflict" }, "conflict"],
  ])("reads %o as %s", (state, status) => {
    expect(saveStatusOf(state, false)).toBe(status);
  });

  it("shows a conflict that a version action met while nothing was unsaved", () => {
    expect(saveStatusOf({ status: "saved" }, true)).toBe("conflict");
  });
});

describe("nextProblem", () => {
  it("stays through every try and goes when a save works", () => {
    const states: AutosaveState[] = [
      { status: "pending" },
      { status: "saving" },
      { status: "retrying", code: "NETWORK_ERROR" },
      { status: "saving" },
      { status: "failed", error: refused },
      { status: "pending" },
      { status: "saving" },
      { status: "saved" },
    ];
    let problem: SaveProblem | null = null;
    const shown = states.map((state) => (problem = nextProblem(problem, state)));
    expect(shown).toEqual([null, null, "retry", "retry", refused, refused, refused, null]);
  });

  it("leaves a conflict to its own question", () => {
    expect(nextProblem("retry", { status: "conflict" })).toBeNull();
  });
});
