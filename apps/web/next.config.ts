/** Next.js config: standalone output for the Docker image; internal packages are compiled from source. */
import { existsSync } from "node:fs";
import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/shared/i18n/request.ts");

/** Loads the repo-root .env.local (the documented place) without overriding variables already set, so apps/web/.env.local still wins (ADR-95). */
const rootEnv = new URL("../../.env.local", import.meta.url).pathname;
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

/**
 * Headers of the public pages (request page and client approval page): never indexed and no referrer, so a shared link is not leaked onward (issue #441).
 *
 * @returns One header rule per language prefix.
 */
function noindexHeaders(): Promise<{ source: string; headers: { key: string; value: string }[] }[]> {
  return Promise.resolve(
    ["/w/:slug", "/en/w/:slug", "/a/:token", "/en/a/:token"].map((source) => ({
      source,
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    })),
  );
}

/**
 * The old start page `/dashboard` is gone; bookmarks and old emails go to `/home` in both languages (issue #503).
 *
 * @returns One redirect per language prefix.
 */
function dashboardRedirects(): Promise<{ source: string; destination: string; permanent: boolean }[]> {
  return Promise.resolve(
    ["", "/en"].map((prefix) => ({
      source: `${prefix}/dashboard/:path*`,
      destination: `${prefix}/home`,
      permanent: false,
    })),
  );
}

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: new URL("../..", import.meta.url).pathname,
  transpilePackages: [
    "@tafsila/api",
    "@tafsila/ui",
    "@tafsila/engine",
    "@tafsila/export",
    "@tafsila/fabric-kb",
    "@tafsila/nesting",
    "@tafsila/pattern-document",
    "@tafsila/test-fixtures",
    "@tafsila/schemas",
    "@tafsila/utils",
    "@tafsila/config",
  ],
  poweredByHeader: false,
  headers: noindexHeaders,
  redirects: dashboardRedirects,
};

/** Source maps are uploaded only when the staging CI provides SENTRY_AUTH_TOKEN, then deleted from the build output. */
export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  telemetry: false,
  release: { name: process.env.SENTRY_RELEASE },
  sourcemaps: { deleteSourcemapsAfterUpload: true },
});
