// Frontend lint rules (ADR-029): design tokens only, logical direction only, no hard-coded UI strings, fetch only in shared/api.
// Each entry is an ESLint `no-restricted-syntax` selector; esquery regexes cannot contain "/".

const RAW_COLOR =
  "(^|[^\\w&])#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})($|[^\\w])|\\b(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\\(";
const ARBITRARY_VALUE = "(^|[\\s:!])-?[a-z][a-z0-9-]*-\\[[^\\]]+\\]";
const PHYSICAL_DIRECTION =
  "(^|[\\s:!])-?((m|p|scroll-m|scroll-p)[lr]|left|right)-|(^|[\\s:!])(text-(left|right)|float-(left|right)|clear-(left|right)|(border|rounded)-(l|r|tl|tr|bl|br)(-|$|\\s))";
const TEXT_ATTRIBUTES = "^(aria-label|aria-description|placeholder|title|alt|label)$";
const LETTERS = "[A-Za-z\\u0600-\\u06FF]";

/**
 * Builds a selector that flags string literals and template parts matching a regex.
 *
 * @param {string} pattern - Regex source (no "/").
 * @returns {string[]} Selectors for string literals and template chunks.
 */
function stringsMatching(pattern) {
  return [`Literal[value=/${pattern}/]`, `TemplateElement[value.raw=/${pattern}/]`];
}

/**
 * Wraps selectors into restricted-syntax entries with one message.
 *
 * @param {string[]} selectors - Selectors.
 * @param {string} message - Why it is forbidden and what to do instead.
 * @returns {{selector: string, message: string}[]} Entries.
 */
function entries(selectors, message) {
  return selectors.map((selector) => ({ selector, message }));
}

/** Design token rules: raw colours and arbitrary Tailwind values are only allowed in packages/ui/src/tokens.css. */
export const tokenRules = [
  ...entries(
    stringsMatching(RAW_COLOR),
    "Raw colour. Use a design token class (bg-primary, text-muted) defined in packages/ui/src/tokens.css.",
  ),
  ...entries(
    stringsMatching(ARBITRARY_VALUE),
    "Arbitrary Tailwind value. Use a token or a scale class; add a token in packages/ui/src/tokens.css if one is missing.",
  ),
  ...entries(
    stringsMatching(PHYSICAL_DIRECTION),
    "Physical direction breaks RTL. Use logical classes: ms-*, me-*, ps-*, pe-*, start-*, end-*, text-start, text-end.",
  ),
];

/** Text rules: every user-facing string comes from messages/{ar,en}.json. */
export const textRules = [
  ...entries(
    [
      `JSXText[value=/${LETTERS}/]`,
      `JSXAttribute[name.name=/${TEXT_ATTRIBUTES}/] > Literal[value=/${LETTERS}/]`,
    ],
    "Hard-coded user-facing text. Add a key to messages/ar.json and messages/en.json and read it with the translation hook.",
  ),
];

/** Message for the fetch restriction. */
export const FETCH_MESSAGE =
  "Only apps/web/src/shared/api may call fetch. Use apiRequest from shared/api so errors become ApiError.";

/** Button rule: a hand-styled `<button className>` in the web app is a sixth button look; use the shared components. */
export const buttonRules = entries(
  ["JSXOpeningElement[name.name='button']:has(JSXAttribute[name.name='className'])"],
  "Hand-styled button. Use Button, IconButton or Chip from @tafsila/ui; if it truly cannot, add the file with a one-line reason to eslint-rules/button-allowlist.mjs.",
);

/** Table rule: a hand-written `<table>` in the web app is another table look; use the shared Table component (#560). */
export const tableRules = entries(
  ["JSXOpeningElement[name.name='table']"],
  "Hand-written table. Use Table from @tafsila/ui; if it truly cannot, add the file with a one-line reason to eslint-rules/table-allowlist.mjs.",
);

/** Names that put markup into a page, copy elements into it or make a file loadable. */
const PAGE_SINKS =
  "/^(innerHTML|outerHTML|srcdoc|insertAdjacentHTML|setHTMLUnsafe|setHTML|write|writeln|createContextualFragment|parseHTMLUnsafe|importNode|adoptNode|cloneNode|append|appendChild|prepend|before|after|insertBefore|insertAdjacentElement|replaceWith|replaceChild|replaceChildren|createElement|createElementNS|setAttribute|setAttributeNS|setAttributeNode|insertNode|createObjectURL|readAsDataURL)$/";

/**
 * Import rule: markup of an imported file never enters the page, not even for a preview (decision 551). It catches
 * mistakes, not somebody who wants to get around it: `Reflect.set` or `Object.assign` still pass, so reviews look too.
 */
export const importedFileRules = entries(
  [
    `MemberExpression[property.name=${PAGE_SINKS}]`,
    `MemberExpression[computed=true][property.value=${PAGE_SINKS}]`,
    `Property[key.name=${PAGE_SINKS}][parent.type='ObjectPattern']`,
    "AssignmentExpression[left.property.name=/^(src|href|data|action|srcset|location)$/]",
    "AssignmentExpression[left.computed=true][left.property.value=/^(src|href|data|action|srcset|location)$/]",
    "JSXAttribute[name.name=/^(dangerouslySetInnerHTML|srcDoc)$/]",
    "JSXOpeningElement[name.name=/^(img|image|iframe|object|embed|use)$/]",
    "NewExpression[callee.name=/^(Image|FileReader|XMLHttpRequest)$/]",
    "ImportDeclaration[source.value='next/image']",
  ],
  "Nothing of an imported file may enter the page. Read it as data in shared/pattern-import and draw from numbers (docs/decisions/551-svg-import.md).",
);
