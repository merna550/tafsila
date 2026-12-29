// Files in apps/web/src that may keep a hand-written <table> (rule in eslint-rules/frontend.mjs).
// Add a file only when the shared Table in packages/ui cannot do the job, with a one-line reason.
// Empty on purpose: every table in the web app uses the shared Table (#560, ADR-560).

/** Files exempt from the table rule, each with the reason it cannot use the shared Table. */
export const TABLE_ALLOWLIST = [];
