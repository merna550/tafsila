/** Public entry of the pattern document entity: opening, autosaving and versions of an edited pattern (FR-EDIT-04). */
export { type AutosaveState } from "./autosave";
export { useAutosave, type AutosaveResult, type AutosaveTarget } from "./hooks/use-autosave";
export {
  useCreatePatternDocument,
  useKeepPatternDocumentVersion,
  usePatternDocument,
  usePatternDocumentVersions,
  useRestorePatternDocumentVersion,
  type OpenedPatternDocument,
  type RestoreInput,
} from "./hooks/use-pattern-documents";
