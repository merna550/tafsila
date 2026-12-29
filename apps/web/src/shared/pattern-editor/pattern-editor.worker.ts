/// <reference lib="webworker" />
/** Web Worker of the pattern editor: the only place the editor loads the engine geometry (issue #550). */
import { handleEditorRequest } from "./editor-handler";
import type { EditorRequest } from "./protocol";

self.onmessage = (event: MessageEvent<EditorRequest>): void => {
  self.postMessage(handleEditorRequest(event.data));
};
