// Behaviour tests for the PreToolUse guards in .claude/hooks (issue #411).
// workflows.test.mjs only checks that the hooks are registered; these run them.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const BASH = "/bin/bash";
const GIT = "/usr/bin/git";

/**
 * Runs a PreToolUse hook script the way Claude Code does: the tool call as JSON on stdin.
 *
 * @param script Hook file name under .claude/hooks.
 * @param toolCall The `tool_name` and `tool_input` the hook is given.
 * @param projectDir Value for CLAUDE_PROJECT_DIR (the repo the hook inspects).
 * @returns True when the hook answered with a deny decision.
 */
function hookDenies(script, toolCall, projectDir = process.cwd()) {
  const file = new URL(`../.claude/hooks/${script}`, import.meta.url).pathname;
  const run = spawnSync(BASH, [file], {
    input: JSON.stringify(toolCall),
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
    encoding: "utf8",
  });
  expect(run.status).toBe(0);
  return /"permissionDecision":\s*"deny"/.test(run.stdout);
}

describe("block-secrets.sh refuses credentials", () => {
  // built at run time so this file never contains something that looks like a real key
  const awsKey = "AKIA" + "A".repeat(16);
  const write = (content) => ({ tool_name: "Write", tool_input: { content } });

  it("denies an AWS key id and a hard-coded password", () => {
    expect(hookDenies("block-secrets.sh", write(`const k = "${awsKey}";`))).toBe(true);
    expect(hookDenies("block-secrets.sh", write(`password = "${"x".repeat(14)}"`))).toBe(true);
  });

  it("denies a credential inside an Edit", () => {
    const edit = { tool_name: "Edit", tool_input: { new_string: `key ${awsKey}` } };
    expect(hookDenies("block-secrets.sh", edit)).toBe(true);
  });

  it("lets ordinary code and placeholders through", () => {
    expect(hookDenies("block-secrets.sh", write("export const add = (a, b) => a + b;"))).toBe(false);
    expect(hookDenies("block-secrets.sh", write('API_KEY = "<your-key-here>"'))).toBe(false);
  });
});

describe("protect-main.sh refuses commits and pushes on the main branch", () => {
  const bash = (command) => ({ tool_name: "Bash", tool_input: { command } });
  const main = "ma" + "in"; // keeps this file's own text from tripping the hook it tests

  /**
   * Makes a throwaway git repo whose current branch is `branch`.
   *
   * @param branch Branch name to start on.
   * @returns The repo directory.
   */
  const repoOn = (branch) => {
    const dir = mkdtempSync(join(tmpdir(), "protect-main-"));
    execFileSync(GIT, ["init", "-q", "-b", branch], { cwd: dir });
    return dir;
  };

  it("denies a push to main from any branch", () => {
    const dir = repoOn("feat/x");
    expect(hookDenies("protect-main.sh", bash(`git push origin ${main}`), dir)).toBe(true);
    expect(hookDenies("protect-main.sh", bash(`git push -u origin HEAD:${main}`), dir)).toBe(true);
  });

  it("denies a commit while on main", () => {
    expect(hookDenies("protect-main.sh", bash('git commit -m "x"'), repoOn(main))).toBe(true);
  });

  it("allows a commit and a push on a feature branch, and unrelated commands on main", () => {
    const feature = repoOn("feat/x");
    expect(hookDenies("protect-main.sh", bash('git commit -m "x"'), feature)).toBe(false);
    expect(hookDenies("protect-main.sh", bash("git push -u origin feat/x"), feature)).toBe(false);
    expect(hookDenies("protect-main.sh", bash("git status"), repoOn(main))).toBe(false);
  });
});
