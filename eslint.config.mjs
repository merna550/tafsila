// Tafsila ESLint config (flat). Enforces docs/CODING_STANDARDS.md.
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import jsdoc from "eslint-plugin-jsdoc";
import sonarjs from "eslint-plugin-sonarjs";
import importPlugin from "eslint-plugin-import-x";
import prettier from "eslint-config-prettier";
import globals from "globals";
import {
  FETCH_MESSAGE,
  buttonRules,
  importedFileRules,
  tableRules,
  textRules,
  tokenRules,
} from "./eslint-rules/frontend.mjs";
import { BUTTON_ALLOWLIST } from "./eslint-rules/button-allowlist.mjs";
import { TABLE_ALLOWLIST } from "./eslint-rules/table-allowlist.mjs";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/storybook-static/**",
      "**/test-results/**",
      "**/.next/**",
      "**/coverage/**",
      "**/*.gen.ts",
      "postman/**",
      "supabase/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  sonarjs.configs.recommended,
  jsdoc.configs["flat/recommended-typescript-error"],
  {
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    plugins: { "import-x": importPlugin },
    rules: {
      // --- Every function / component / type documents its purpose ---
      "jsdoc/require-jsdoc": [
        "error",
        {
          publicOnly: false,
          require: {
            FunctionDeclaration: true,
            FunctionExpression: false,
            ArrowFunctionExpression: false,
            MethodDefinition: true,
            ClassDeclaration: true,
          },
          // Named arrow functions (const x = () => …) and types need docs; inline callbacks do not.
          contexts: [
            "VariableDeclaration > VariableDeclarator > ArrowFunctionExpression",
            "TSInterfaceDeclaration",
            "TSTypeAliasDeclaration",
            "TSEnumDeclaration",
          ],
          checkConstructors: false,
        },
      ],
      "jsdoc/require-description": ["error", { contexts: ["any"] }],
      "jsdoc/require-param-description": "error",
      "jsdoc/require-returns-description": "error",
      "jsdoc/tag-lines": ["error", "any", { startLines: 1 }],
      "jsdoc/require-param": ["error", { checkDestructured: false }],
      "jsdoc/check-param-names": ["error", { checkDestructured: false }],

      // --- Readability / size ---
      complexity: ["error", 10],
      "max-depth": ["error", 3],
      "max-params": ["error", 4],
      "max-lines-per-function": ["error", { max: 60, skipBlankLines: true, skipComments: true }],
      "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
      "no-nested-ternary": "error",
      "sonarjs/cognitive-complexity": ["error", 15],
      "no-magic-numbers": [
        "warn",
        {
          ignore: [-1, 0, 1, 2, 100],
          ignoreArrayIndexes: true,
          ignoreDefaultValues: true,
          enforceConst: true,
        },
      ],

      // --- Safety ---
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "no-console": ["error", { allow: ["warn", "error"] }],

      // --- Structure ---
      // External packages cannot import our code, so the cycle check skips them (it cannot parse every vendor package, e.g. inngest).
      "import-x/no-cycle": ["error", { ignoreExternal: true }],
      "import-x/no-duplicates": "error",
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["../../../*"],
              message: "Import shared code from its package (e.g. @tafsila/engine), not deep relative paths.",
            },
          ],
        },
      ],
    },
  },
  {
    // Frontend (ADR-029): tokens only, logical direction only, strings from messages, fetch only in shared/api.
    files: ["apps/web/src/**/*.{ts,tsx}", "packages/ui/src/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}", "**/*.stories.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": ["error", ...tokenRules, ...textRules],
      "no-restricted-globals": ["error", { name: "fetch", message: FETCH_MESSAGE }],
      "no-restricted-properties": [
        "error",
        { object: "window", property: "fetch", message: FETCH_MESSAGE },
        { object: "globalThis", property: "fetch", message: FETCH_MESSAGE },
      ],
    },
  },
  {
    // One button system (#519): no hand-styled <button className> and no <table> (#560) in the web app (packages/ui is where buttons live).
    files: ["apps/web/src/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}", "**/*.stories.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", ...tokenRules, ...textRules, ...buttonRules, ...tableRules] },
  },
  // The few files that may keep a raw button; each has a one-line reason in the allow-list (ESLint rejects an empty `files`).
  ...(BUTTON_ALLOWLIST.length > 0
    ? [
        {
          files: BUTTON_ALLOWLIST.map((entry) => entry.file),
          rules: { "no-restricted-syntax": ["error", ...tokenRules, ...textRules, ...tableRules] },
        },
      ]
    : []),
  // Files that may keep a hand-written table; each has a one-line reason in the allow-list (ESLint rejects an empty `files`).
  ...(TABLE_ALLOWLIST.length > 0
    ? [
        {
          files: TABLE_ALLOWLIST.map((entry) => entry.file),
          rules: { "no-restricted-syntax": ["error", ...tokenRules, ...textRules, ...buttonRules] },
        },
      ]
    : []),
  {
    // Imported files are hostile (decision 551): nothing of them may enter the page, so no way to add markup or load a file.
    files: [
      "apps/web/src/shared/pattern-import/**/*.{ts,tsx}",
      "apps/web/src/features/pattern-import/**/*.{ts,tsx}",
    ],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...tokenRules,
        ...textRules,
        ...buttonRules,
        ...tableRules,
        ...importedFileRules,
      ],
    },
  },
  {
    // Engine purity (SRS §3.3, decision 124): same input, same output, so no randomness and no clock. The pattern
    // document (decision 548) follows it: ids come from the caller.
    files: ["packages/engine/src/**/*.ts", "packages/pattern-document/src/**/*.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        {
          object: "Math",
          property: "random",
          message: "The engine is deterministic: no Math.random (SRS §3.3).",
        },
      ],
      "no-restricted-globals": [
        "error",
        { name: "Date", message: "The engine is deterministic: no Date or clock (SRS §3.3)." },
      ],
    },
  },
  {
    // The API client is the one place allowed to call fetch.
    files: ["apps/web/src/shared/api/**/*.ts"],
    rules: { "no-restricted-globals": "off", "no-restricted-properties": "off" },
  },
  {
    // Config and script files (JS or outside a tsconfig): lint without type information.
    files: ["**/*.mjs", "**/*.cjs", "**/*.config.ts", "**/*.config.mjs"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { parserOptions: { projectService: false }, globals: { ...globals.node } },
    rules: { "jsdoc/require-jsdoc": "off", "no-magic-numbers": "off", "no-console": "off" },
  },
  {
    // Plain-JS scripts keep their types in JSDoc (no TypeScript annotations), so the TS-flavoured JSDoc rules are relaxed.
    files: ["scripts/**/*.mjs", "eslint-rules/**/*.mjs"],
    rules: {
      "jsdoc/no-types": "off",
      "@typescript-eslint/explicit-module-boundary-types": "off",
      "max-lines-per-function": ["error", { max: 60, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // Storybook config imports ESM-only Vite plugins that the cycle resolver cannot load.
    files: ["packages/ui/.storybook/**"],
    rules: { "import-x/no-cycle": "off" },
  },
  {
    // Binary image formats are made of marker bytes, which are named by the comment beside each, not by constants.
    files: [
      "packages/api/src/domain/strip-image-metadata.ts",
      "packages/api/src/adapters/memory/photo-downloader.ts",
    ],
    rules: { "no-magic-numbers": "off" },
  },
  {
    // The error catalogue gets one entry per error code and only grows with the API.
    files: ["packages/api/src/domain/errors.ts"],
    rules: { "max-lines": "off" },
  },
  {
    // The container wires one repository per port and only grows with the API (the #430 payments port took it past 300).
    files: ["packages/api/src/container.ts"],
    rules: { "max-lines": "off" },
  },
  {
    // Database types mirror every table (generated by `pnpm db:types` when Docker is available); they only grow with the schema.
    files: ["packages/api/src/adapters/supabase/database.types.ts"],
    rules: { "max-lines": "off" },
  },
  {
    // Stories are examples: the story name is its documentation.
    files: ["**/*.stories.tsx"],
    rules: { "jsdoc/require-jsdoc": "off", "max-lines-per-function": "off" },
  },
  {
    // Tests: allow longer blocks and anonymous callbacks without JSDoc.
    files: ["**/*.test.ts", "**/*.test.tsx", "**/*.test.mjs", "**/*.spec.ts", "e2e/**"],
    rules: {
      "jsdoc/require-jsdoc": "off",
      "max-lines-per-function": "off",
      "no-magic-numbers": "off",
      "sonarjs/no-duplicate-string": "off",
    },
  },
  prettier,
);
