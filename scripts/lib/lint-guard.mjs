// Shared helpers of the lint-guard tests (button guard #519, table guard #560): lint a snippet in a fixture folder of apps/web.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { ESLint } from "eslint";
import { afterAll, beforeAll } from "vitest";
import { acquireFixtureLock } from "./fixture-lock.mjs";

/** Repository root, with a trailing slash. */
export const ROOT = new URL("../..", import.meta.url).pathname;
/** Time a lint run may take in a test. */
export const SLOW_TEST_MS = 60_000;
const LOCK_WAIT_MS = 16 * 60_000;

/**
 * Builds a one-component source around some JSX.
 *
 * @param jsx The JSX expression.
 * @returns The source text.
 */
export const component = (jsx) => `export const X = (): null => {\n  void (${jsx});\n  return null;\n};\n`;

/**
 * Makes a linter for one guard: it lints a source (written to the fixture file, or an allow-listed file's own path) and returns the guard's messages.
 *
 * @param fixtureDir Fixture folder relative to the repository root.
 * @param messagePrefix Start of the guard's lint message.
 * @returns The `guardMessages(code, filePath?)` function; also registers the fixture lock and clean-up hooks.
 */
export function useLintGuard(fixtureDir, messagePrefix) {
  const webFile = `${fixtureDir}/components/a.tsx`;
  let releaseLock = () => {};
  beforeAll(async () => {
    releaseLock = await acquireFixtureLock(ROOT);
  }, LOCK_WAIT_MS);
  afterAll(() => {
    rmSync(`${ROOT}${fixtureDir}`, { recursive: true, force: true });
    releaseLock();
  });
  return async (code, filePath = webFile) => {
    if (filePath === webFile) {
      mkdirSync(dirname(`${ROOT}${filePath}`), { recursive: true });
      writeFileSync(`${ROOT}${filePath}`, code);
    }
    const [result] = await new ESLint({ cwd: ROOT }).lintText(code, { filePath });
    return result.messages.filter((m) => m.message.startsWith(messagePrefix));
  };
}
