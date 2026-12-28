import { defineConfig } from "vitest/config";

/** Pattern document tests; `test` enforces the 85% coverage floor of SRS NFR-10. */
export default defineConfig({
  test: {
    // Lets the speed guard allow for the slowdown of v8 coverage instrumentation.
    env: { COVERAGE_RUN: process.argv.includes("--coverage") ? "1" : "" },
    // The round trip drafts every design fixture; with v8 coverage on shared CI runners it is slow.
    testTimeout: 60_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/test-support/**"],
      thresholds: { lines: 85, branches: 85, functions: 85 },
    },
  },
});
