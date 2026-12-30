# ADR-551 · 2026-12-30 · SVG import: the page reads the file as data, the worker calculates, and the user says which line it is

**Decision** (issue #551, slices A and B of [the plan](../plans/551-svg-import.md); no costly or irreversible choice):

1. **The page parses, the worker calculates.** `DOMParser` does not exist in a worker, so `shared/pattern-import/read-svg-file.ts` is the only code that sees elements of the file. It hands plain data (attributes as text, short clean names) to the editor worker, which does all geometry in `@tafsila/pattern-document/import`. The file is never uploaded, attached to the page, copied into it or used as a picture.
2. **The user says which line the file holds.** "Without allowance" takes it as the stitch line, "with allowance" as the cut line. There is no preset answer. A piece whose cut line would move by more than 0.1 mm is refused with its reason, never changed.
3. **A file without a real unit must have its size confirmed.** `isSizeKnown` is false then, and 96 pixels are one inch until she corrects it.
4. **Not supported, but counted:** entities and compression are refused; `<use>`, pictures, texts and inner drawings are left out and counted; a shape with an unreadable number, or a transform written in CSS, is counted as unreadable and never read by half. A `<style>` sheet that hides, moves or reshapes something is not applied: it is counted, and the size is then not taken as known.
5. **Inner lines are not imported yet.** They are counted. Format 2 (#552) has a place for them since this was planned, so the import can fill it later.
6. **Imported drawings will be listed under the "file" card**, not between designs. This comes with the dialog (slice C).

Found while building:

7. **Limits and codes are part of the main entry** (`src/import/contract.ts`), because the page needs them. The geometry is only in `./import`; dependency-cruiser and the chunk guard hold that line.
8. **Arcs do not go through `svgpath`.** Its quarter-turn cubics are 0.3 mm off at the radius of a circle skirt. We find the centre ourselves and use the engine's `arcToCubics`. `svgpath` still parses the text and makes it absolute.
9. **The limit of 100 closed lines counts lines of at least 2% of the largest.** Otherwise letters drawn as outlines would refuse a good pattern. Path commands, elements and nodes are limited for all.
10. **A document is drawn and checked in the worker inside the 10 s** before it is handed out, so a stored file cannot freeze the editor later.
11. **A drawing of its own is opened at `/drawings/[documentId]/edit`.** "Edited by hand" is said only about engine patterns: a drawing without a design has nothing to differ from.

**Reason:** a file from outside is hostile until it has become numbers, and a pattern of the wrong size or with the allowance added twice ruins cloth.

**Alternatives rejected:** cleaning the SVG and showing it (a cleaner that misses one case is a hole); a sandboxed frame (still renders the file, still no worker); a hand-written XML parser in the worker (new risk, slower to trust); guessing the line or the size.

**Known limits:** the 10 s start when the request is sent, so they include loading the worker on a very slow first visit. Firefox and Safari were not measured; our own checks run before their parser. The app has no Content-Security-Policy, which would be a second wall.

**Revisit when:** inner lines are wanted as internal lines of format 2, or PDF and DXF import is built (P2d): `outlines.ts` knows no SVG and serves them too.
