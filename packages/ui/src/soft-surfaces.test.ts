import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIR = new URL(".", import.meta.url).pathname;

/** Source files that may use the control border colour: only the shared field and control constants. */
const ALLOWED = new Set(["styles.ts"]);

/**
 * Lists the non-test, non-story source files of this package.
 *
 * @returns File names inside `packages/ui/src`.
 */
function sourceFiles(): string[] {
  return readdirSync(DIR).filter(
    (name) => /\.tsx?$/.test(name) && !/\.(test|stories)\.tsx?$/.test(name) && !ALLOWED.has(name),
  );
}

describe("soft surfaces (issue #515)", () => {
  it("no component draws a container with the control border colour", () => {
    const offenders = sourceFiles().filter((name) =>
      readFileSync(join(DIR, name), "utf8").includes("border-border"),
    );
    expect(offenders).toEqual([]);
  });
});
