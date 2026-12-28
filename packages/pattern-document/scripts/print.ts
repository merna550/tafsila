/**
 * Prints an engine pattern before and after one edit (issue #548), for the manual test cases:
 * `pnpm --filter @tafsila/pattern-document print <fixture> <size> [<piece> <node> <dxMm> <dyMm>]`.
 * It writes two 1:1 sheets, lists the problems in Arabic and English, and exits with 1 when there is one.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEFAULT_ENGINE_OPTIONS, generatePattern, renderPrintSheet } from "@tafsila/engine";
import type { PatternDocument } from "@tafsila/schemas";
import * as fixtures from "@tafsila/test-fixtures";
import { applyCommand, openPatternDocument } from "../src";
import { fromPatternResult, toPatternResult } from "../src/adapter";

/** Exit code: the pattern has a problem. */
const EXIT_PROBLEM = 1;
/** Exit code: wrong arguments. */
const EXIT_USAGE = 2;

/**
 * Writes one line to standard output.
 *
 * @param line - The text.
 */
function out(line: string): void {
  process.stdout.write(`${line}\n`);
}

/**
 * Stops with a message about the arguments.
 *
 * @param message - What is wrong.
 */
function stop(message: string): never {
  console.error(message);
  process.exit(EXIT_USAGE);
}

/**
 * Moves one node.
 *
 * @param doc - The document.
 * @param move - Piece id, node id, and the distances in mm.
 * @returns The edited document.
 */
function moved(doc: PatternDocument, move: readonly string[]): PatternDocument {
  const [pieceId = "", nodeId = "", dxMm, dyMm] = move;
  const piece = doc.pieces.find((p) => p.id === pieceId);
  if (!piece) return stop(`Pieces: ${doc.pieces.map((p) => p.id).join(" ")}`);
  const node = piece.nodes.find((n) => n.id === nodeId);
  if (!node) {
    const nodes = piece.nodes.map((n) => `  ${n.id} at ${n.at.x.toFixed(1)}, ${n.at.y.toFixed(1)} mm`);
    const edges = piece.edges.map((e) => `  ${e.id}: ${e.fromNode} to ${e.toNode}`);
    return stop([`Nodes of ${pieceId}:`, ...nodes, "Edges:", ...edges].join("\n"));
  }
  const to = { x: node.at.x + Number(dxMm ?? 0), y: node.at.y + Number(dyMm ?? 0) };
  return applyCommand(doc, { type: "move-node", payload: { pieceId, nodeId, to } });
}

const [name = "", size = "", ...move] = process.argv.slice(2);
const spec = (fixtures as Record<string, unknown>)[name];
const entry = fixtures.SIZE_MATRIX.find((e) => e.id === size);
if (!spec || !entry)
  stop(
    "Usage: pnpm --filter @tafsila/pattern-document print <fixture, e.g. seedDress> <size, e.g. size-m> [<piece> <node> <dxMm> <dyMm>]\nA wrong piece or node lists the ones that exist.",
  );
const pattern = generatePattern(spec, entry.measurements, { ...DEFAULT_ENGINE_OPTIONS, sizeLabel: entry.id });
const stored = JSON.stringify(fromPatternResult(pattern, { title: name }));
const doc = openPatternDocument(JSON.parse(stored));
const result = toPatternResult(move.length > 0 ? moved(doc, move) : doc);
const sheets = { direct: pattern, document: result };
for (const [label, sheet] of Object.entries(sheets)) {
  const file = resolve(`pattern-${name}-${size}-${label}.svg`);
  writeFileSync(file, renderPrintSheet(sheet));
  out(`Wrote ${file}`);
}
out("Print both at 100% (actual size) and check that the square measures 100 mm.");
const problems = result.validation.checks.filter((c) => c.status === "fail");
for (const { code, message } of problems) out(`${code}: ${message.ar} | ${message.en}`);
if (problems.length > 0) process.exitCode = EXIT_PROBLEM;
