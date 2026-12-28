/**
 * Entry `@tafsila/pattern-document/adapter`: between the document and the engine's `PatternResult`. It loads the
 * engine's finishing steps, so only workers and the server import it (dependency-cruiser checks the web app).
 */
export * from "./from-result";
export * from "./to-result";
