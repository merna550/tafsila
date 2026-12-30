---
packages: [svgpath]
level: intermediate
adr: ADR-551
---

# svgpath

**In one line:** Reads the `d` text of an SVG path into a list of commands; we use it to import patterns drawn in other programs.

## What it is (plain words)

A path in an SVG file is one text, such as `M0 0h10v10z`, with short forms, relative steps and many ways to write a number. `svgpath` turns it into a list like `["L", 10, 0]` and can make every command absolute.

## Why we chose it

Small (43 kB, no dependencies, MIT) and fast: 2 MB of path data takes 0.2 s. See [decision 551](../../decisions/551-svg-import.md) and [ADR-541](../../decisions/541-pattern-editor.md).

## Alternatives we considered (and why not)

Our own parser (the number grammar has many traps), or the browser's `getPathData` (needs a live element, not available in a worker).

## When we would change it

A path it reads differently from the browsers, or a fault that nobody fixes.

## Where it lives in our code

Only `packages/pattern-document/src/import/svg/path-data.ts`, in the editor worker. `scripts/check-engine-chunk.mjs` fails the build when it lands in a page.

## The 20% you need

`svgpath(d).abs().unshort()` makes all commands absolute and writes out `S` and `T`; `.segments` is the list, `.err` the first error. We turn commands into lines and cubics ourselves.

## Commands you'll use

`pnpm --filter @tafsila/pattern-document test`

## Common mistakes

- **Not looking at `.err`.** On a broken text it keeps the good half, and half a piece looks like a piece. We refuse the whole path.
- **Using its `transform`.** A broken transform is ignored in silence. We have our own strict reader in `matrix.ts`.
- **Using `unarc`.** One curve per quarter turn is 0.3 mm off on a circle skirt.

## Learn more

[svgpath](https://github.com/fontello/svgpath), [paths on MDN](https://developer.mozilla.org/en-US/docs/Web/SVG/Tutorial/Paths).
