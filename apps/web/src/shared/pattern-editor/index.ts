/** Public entry of the editor worker: the hook and the message types. The worker file is never exported. */
export { useEditorWorker } from "./use-editor-worker";
export type { EditorClient, EditorWorker, EditorWorkerFactory } from "./editor-client";
export type { EditorAnswers, EditorCheck, EditorJobs, EditorKind, EditorOutcome } from "./protocol";
