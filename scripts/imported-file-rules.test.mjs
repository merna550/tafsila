// The lint rule that keeps imported files out of the page (issue #551) finds what it must and lets the reader be.
import { Linter } from "eslint";
import { expect, it } from "vitest";
import { importedFileRules } from "../eslint-rules/frontend.mjs";

const linter = new Linter();
const config = {
  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  rules: { "no-restricted-syntax": ["error", ...importedFileRules] },
};

it.each([
  "el.innerHTML = text;",
  'el["innerHTML"] = text;',
  "document.body.appendChild(root);",
  "document.importNode(root, true);",
  'el.setAttribute("onload", text);',
  'document.createElement("script");',
  "const { appendChild } = document.body;",
  "frame.src = url;",
  'frame["src"] = url;',
  "URL.createObjectURL(file);",
  "new Image();",
  "const a = <div dangerouslySetInnerHTML={{ __html: text }} />;",
  "const a = <img src={url} />;",
])("refuses %s", (code) => {
  expect(linter.verify(code, config).length).toBeGreaterThan(0);
});

it("allows reading attributes and lists", () => {
  const code = 'shapes.push(el.getAttribute("d")); new DOMParser().parseFromString(text, "image/svg+xml");';
  expect(linter.verify(code, config)).toEqual([]);
});
