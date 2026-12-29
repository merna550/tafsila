// Proves the button guard of issue #519: a hand-styled <button className> in apps/web/src fails lint,
// the shared components and class-less buttons pass, and an allow-listed file is exempt.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUTTON_ALLOWLIST } from "../eslint-rules/button-allowlist.mjs";
import { ROOT, SLOW_TEST_MS, component, useLintGuard } from "./lib/lint-guard.mjs";

const guardMessages = useLintGuard("apps/web/src/features/zz-button-guard", "Hand-styled button");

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
