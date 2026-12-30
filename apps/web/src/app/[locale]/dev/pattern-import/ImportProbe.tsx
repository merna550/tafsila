"use client";
/** Dev-only: reads a chosen file as the import does and prints what came out, or the code of the refusal (issue #551). */
import { ImportError, type MadeImport } from "@tafsila/pattern-document";
import { useState, type ReactElement } from "react";
import { useEditorWorker, type EditorClient } from "@/shared/pattern-editor";
import { readSvgFile } from "@/shared/pattern-import";

/**
 * Runs the whole import of a file: the page reads it, the worker finds the pieces and makes the document.
 *
 * @param run - Sends a request to the worker.
 * @param file - The file.
 * @returns What was read and made, or an error code.
 */
async function importFile(run: EditorClient["run"], file: File): Promise<MadeImport | object> {
  const read = await run("read-svg", { data: await readSvgFile(file) });
  if ("stale" in read) return read;
  if (!read.ok) return { code: read.error.code };
  const { drawing } = read.answer;
  const { pieces, unitMm } = drawing;
  const allowance = { kind: "without" } as const;
  const made = await run("make-import", {
    choice: { title: file.name, unitMm, correction: 1, allowance, pieces },
  });
  if ("stale" in made) return made;
  return made.ok ? { drawing, document: made.answer.document } : { code: made.error.code };
}

/**
 * Renders the file field and the outcome as text.
 *
 * @returns The probe.
 */
export function ImportProbe(): ReactElement {
  const run = useEditorWorker();
  const [outcome, setOutcome] = useState("");
  /**
   * Imports the chosen file.
   *
   * @param file - The file.
   */
  const choose = async (file: File): Promise<void> => {
    setOutcome("");
    const result = await importFile(run, file).catch((error: unknown) => ({
      code: error instanceof ImportError ? error.code : String(error),
    }));
    setOutcome(JSON.stringify(result));
  };
  return (
    <main>
      <input
        type="file"
        data-testid="import-file"
        onChange={({ target }) => (target.files?.[0] ? void choose(target.files[0]) : undefined)}
      />
      <output data-testid="import-outcome">{outcome}</output>
    </main>
  );
}
