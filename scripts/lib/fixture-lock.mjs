// Serialises the tests that write temporary fixture files under apps/web/src (issue #547).
// Both scanners (dependency-cruiser, ESLint) read the whole folder, so a fixture written or deleted by
// another test file mid-scan made them fail intermittently. One lock per checkout keeps them one at a time.
import { createHash } from "node:crypto";
import { mkdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const POLL_MS = 200;
const STALE_MS = 10 * 60_000;
const WAIT_MS = 15 * 60_000;

/**
 * Builds the lock folder path for a checkout, so two worktrees do not block each other.
 *
 * @param root Absolute repository root.
 * @returns The lock folder path.
 */
const lockPath = (root) =>
  join(tmpdir(), `tafsila-fixture-${createHash("sha1").update(root).digest("hex").slice(0, 12)}.lock`);

/**
 * Tells whether a lock folder was left behind by a crashed run.
 *
 * @param path Lock folder path.
 * @returns True when it is older than the stale limit.
 */
function isStale(path) {
  try {
    return Date.now() - statSync(path).mtimeMs > STALE_MS;
  } catch {
    return false;
  }
}

/**
 * Waits for the fixture lock of a checkout and takes it.
 *
 * @param root Absolute repository root.
 * @returns A function that releases the lock.
 */
export async function acquireFixtureLock(root) {
  const path = lockPath(root);
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    try {
      mkdirSync(path);
      return () => rmSync(path, { recursive: true, force: true });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      if (isStale(path)) rmSync(path, { recursive: true, force: true });
      else if (Date.now() > deadline) throw new Error(`Timed out waiting for ${path}`, { cause: error });
      else await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
  }
}
