/** Dev-only: runs the reader of imported files in a real browser for the hostile-file tests (issue #551); 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { ImportProbe } from "./ImportProbe";

/**
 * Shows the bare file field of the tests; the real dialog comes with its approved board.
 *
 * @returns The page.
 */
export default function PatternImportDevPage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return <ImportProbe />;
}
