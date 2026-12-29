// Proves the button guard of issue #519: a hand-styled <button className> in apps/web/src fails lint,
// the shared components and class-less buttons pass, and an allow-listed file is exempt.
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ESLint } from "eslint";
import { acquireFixtureLock } from "./lib/fixture-lock.mjs";
import { BUTTON_ALLOWLIST } from "../eslint-rules/button-allowlist.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const FIXTURE_DIR = "apps/web/src/features/zz-button-guard";
const WEB_FILE = `${FIXTURE_DIR}/components/a.tsx`;
const SLOW_TEST_MS = 60_000;

/**
 * Lints a component source (written to a fixture file, or an allow-listed file's own path) and returns the button-guard messages.
 *
 * @param code Component source.
 * @param filePath Path relative to the repository root; the fixture file when omitted.
 * @returns The messages from the button rule.
 */
async function guardMessages(code, filePath = WEB_FILE) {
  if (filePath === WEB_FILE) {
    mkdirSync(dirname(`${ROOT}${filePath}`), { recursive: true });
    writeFileSync(`${ROOT}${filePath}`, code);
  }
  const [result] = await new ESLint({ cwd: ROOT }).lintText(code, { filePath });
  return result.messages.filter((m) => m.message.startsWith("Hand-styled button"));
}

/**
 * Builds a one-component source around some JSX.
 *
 * @param jsx The JSX expression.
 * @returns The source text.
 */
const component = (jsx) => `export const X = (): null => {\n  void (${jsx});\n  return null;\n};\n`;

const LOCK_WAIT_MS = 16 * 60_000;
let releaseLock = () => {};
beforeAll(async () => {
  releaseLock = await acquireFixtureLock(ROOT);
}, LOCK_WAIT_MS);

afterAll(() => {
  rmSync(`${ROOT}${FIXTURE_DIR}`, { recursive: true, force: true });
  releaseLock();
});

describe("button guard", () => {
  it(
    "rejects <button className> in the web app",
    async () => {
      expect(await guardMessages(component('<button type="button" className="x" />'))).toHaveLength(1);
    },
    SLOW_TEST_MS,
  );

  it(
    "accepts a button without className (it only wraps a native control)",
    async () => {
      expect(await guardMessages(component('<button type="button" />'))).toHaveLength(0);
    },
    SLOW_TEST_MS,
  );

  it(
    "accepts the shared components with a className",
    async () => {
      expect(await guardMessages(component('<Button className="x" />'))).toHaveLength(0);
    },
    SLOW_TEST_MS,
  );

  it(
    "exempts every allow-listed file and gives each a reason",
    async () => {
      expect(BUTTON_ALLOWLIST.length).toBeGreaterThan(0);
      for (const entry of BUTTON_ALLOWLIST) {
        expect(entry.reason.length).toBeGreaterThan(10);
        expect(
          await guardMessages(component('<button type="button" className="x" />'), entry.file),
        ).toHaveLength(0);
      }
    },
    SLOW_TEST_MS,
  );

  it("lists only files that exist, so a rename cannot leave a stale exemption", () => {
    for (const entry of BUTTON_ALLOWLIST) expect(existsSync(`${ROOT}${entry.file}`), entry.file).toBe(true);
  });
});
