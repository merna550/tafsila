// Guards the e2e job's sharding: the suite no longer fits one 25-minute job (issue #407).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const job = parse(readFileSync(new URL("../.github/workflows/e2e.yml", import.meta.url), "utf8")).jobs.e2e;

describe("e2e workflow shards", () => {
  it("runs two shards that do not cancel each other", () => {
    expect(job.strategy.matrix.shard).toEqual([1, 2]);
    expect(job.strategy["fail-fast"]).toBe(false);
  });

  it("passes the shard to Playwright and keeps the report names apart", () => {
    const run = job.steps.find((step) => step.name === "Build and run the e2e flows").run;
    expect(run).toContain("--shard=${{ matrix.shard }}/2");
    const upload = job.steps.find((step) => step.uses?.startsWith("actions/upload-artifact"));
    expect(upload.with.name).toContain("${{ matrix.shard }}");
  });
});
