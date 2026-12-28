import { defineConfig } from "vitest/config";

/** Prototype tests of the editable pattern document (spike #541). */
export default defineConfig({ test: { testTimeout: 60_000 } });
