"use client";
/** Hook that owns the editor worker of one screen (issue #550). */
import { useCallback, useEffect, useRef } from "react";
import {
  createEditorClient,
  type EditorClient,
  type EditorWorker,
  type EditorWorkerFactory,
} from "./editor-client";

/**
 * Creates the real module worker; Next bundles it as its own chunk.
 *
 * @returns The worker.
 */
function createBrowserEditorWorker(): EditorWorker {
  return new Worker(new URL("./pattern-editor.worker.ts", import.meta.url), {
    type: "module",
  }) as EditorWorker;
}

/**
 * Starts the worker on the first request and stops it on unmount.
 *
 * @param createWorker - Worker factory, read once; tests pass a fake.
 * @returns A stable function that sends one request; see {@link EditorClient.run}.
 */
export function useEditorWorker(
  createWorker: EditorWorkerFactory = createBrowserEditorWorker,
): EditorClient["run"] {
  const factory = useRef(createWorker);
  const client = useRef<EditorClient | null>(null);
  useEffect(
    () => () => {
      client.current?.dispose();
      client.current = null;
    },
    [],
  );
  return useCallback<EditorClient["run"]>((kind, job) => {
    client.current ??= createEditorClient(factory.current);
    return client.current.run(kind, job);
  }, []);
}
