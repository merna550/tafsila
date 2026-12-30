/** Public entry of the pattern document entity: opening, autosaving and versions of an edited pattern (FR-EDIT-04). */
export { isDocumentConflict, type AutosaveState } from "./autosave";
export { useAutosave } from "./hooks/use-autosave";
export {
  fetchPatternDocument,
  useCreatePatternDocument,
  useDeletePatternDocument,
  useDeletePatternDocumentVersion,
  useKeepPatternDocumentVersion,
  useNewerSavedAt,
  usePatternDocument,
  usePatternDocuments,
  usePatternDocumentVersions,
  useRestorePatternDocumentVersion,
  useVersionDocument,
  type OpenedPatternDocument,
} from "./hooks/use-pattern-documents";
