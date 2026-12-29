// Proves the table guard of issue #560: a hand-written <table> in apps/web/src fails lint,
// the shared Table passes, and an allow-listed file is exempt.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TABLE_ALLOWLIST } from "../eslint-rules/table-allowlist.mjs";
import { ROOT, SLOW_TEST_MS, component, useLintGuard } from "./lib/lint-guard.mjs";

const guardMessages = useLintGuard("apps/web/src/features/zz-table-guard", "Hand-written table");

describe("table guard", () => {
  it(
    "rejects a hand-written <table> in the web app",
    async () => {
      expect(await guardMessages(component("<table />"))).toHaveLength(1);
    },
    SLOW_TEST_MS,
  );

  it(
    "accepts the shared Table",
    async () => {
      expect(await guardMessages(component("<Table />"))).toHaveLength(0);
    },
    SLOW_TEST_MS,
  );

  it(
    "exempts every allow-listed file and gives each a reason",
    async () => {
      for (const entry of TABLE_ALLOWLIST) {
        expect(entry.reason.length).toBeGreaterThan(10);
        expect(await guardMessages(component("<table />"), entry.file)).toHaveLength(0);
      }
    },
    SLOW_TEST_MS,
  );

  it("lists only files that exist, so a rename cannot leave a stale exemption", () => {
    for (const entry of TABLE_ALLOWLIST) expect(existsSync(`${ROOT}${entry.file}`), entry.file).toBe(true);
  });
});
