import { describe, expect, it } from "vitest";
import { hidesByStyle, isUnseenElement, movesByStyle, reshapesByStyle, sheetMatters } from "./svg-style";

describe("CSS of an imported file", () => {
  it.each<[string | null, boolean, boolean]>([
    [null, false, false],
    // Written by Inkscape on every shape.
    ["display:inline;fill:none;stroke-width:0.5;stroke:#000;stop-color:#000", false, false],
    ["fill:red; display : none", true, false],
    ["display:none !important", true, false],
    ["transform:scale(2)", false, true],
    ["fill:red;-webkit-transform:scale(2)", false, true],
    ["SCALE: 2", false, true],
    ["d:path('M0 0')", false, true],
    ["/**/transform:scale(2)", false, true],
    ["tr\\61nsform:scale(2)", false, true],
  ])("%j: hidden %s, reshaped %s", (style, isHidden, isReshaped) => {
    expect(hidesByStyle(style)).toBe(isHidden);
    expect(reshapesByStyle(style)).toBe(isReshaped);
  });

  it.each<[string | null, boolean]>([
    [null, false],
    ["width:100%;height:auto", false],
    ["width:100%;transform:scale(2)", true],
  ])("%j moves its content: %s", (style, isMoved) => {
    expect(movesByStyle(style)).toBe(isMoved);
  });

  it.each<[string, boolean]>([
    ["", false],
    // Written by Illustrator in every file.
    [".cls-1{fill:none;stroke:#1d1d1b;stroke-width:0.25px;}.cls-2{font-size:12px}", false],
    [".a{fill:none}.b{display:none}", true],
    [".a{transform:scale(2)}", true],
    ["@media print{.a{width:5px}}", true],
    ["@import url(a.css);", true],
    [".a{/* */fill:none}", true],
    [".a{visibility:hidden}", true],
    [".a{visibility:var(--x)}", true],
    [".a{opacity:0}", true],
    [".a{opacity:0.5}.b{visibility:visible}", false],
    [".a{clip-path:url(#c)}", true],
  ])("sheet %j matters: %s", (css, matters) => {
    expect(sheetMatters(css)).toBe(matters);
  });

  it.each<[Partial<Record<"style" | "visibility" | "opacity", string>>, boolean]>([
    [{}, false],
    [{ opacity: "0.5", visibility: "visible", style: "opacity:1" }, false],
    [{ visibility: " Hidden" }, true],
    [{ opacity: "0" }, true],
    [{ style: "visibility:collapse" }, true],
    [{ style: "fill:red;opacity:0%" }, true],
  ])("%j is unseen: %s", (attributes, isUnseen) => {
    expect(isUnseenElement({ style: null, visibility: null, opacity: null, ...attributes })).toBe(isUnseen);
  });
});
