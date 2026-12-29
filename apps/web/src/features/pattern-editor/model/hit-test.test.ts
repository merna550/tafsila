import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { hitNode, toCanvas, toScreen } from "./hit-test";

const square = { ...squareDocument.pieces[0]!, placement: { x: 50, y: 0, rotationDeg: 0 } };
const view = { zoom: 2, tx: 10, ty: 20 };

describe("hitNode", () => {
  // top-right is at (200, 0) in the piece, so at (510, 20) on the screen; its handle is at (590, 220).
  it("finds a node within 10 px of a mouse and 22 px of a finger", () => {
    const press = { at: { x: 525, y: 20 } };
    expect(hitNode(square, undefined, view, { ...press, pointerType: "mouse" })).toBeNull();
    expect(hitNode(square, undefined, view, { ...press, pointerType: "touch" })).toMatchObject({
      node: { id: "top-right" },
      part: "node",
    });
  });

  it("finds a handle only on the selected node", () => {
    const press = { at: { x: 591, y: 219 }, pointerType: "mouse" };
    expect(hitNode(square, undefined, view, press)).toBeNull();
    expect(hitNode(square, "top-right", view, press)).toMatchObject({ part: "out" });
  });

  it("prefers the nearer of a node and a handle", () => {
    const nodes = square.nodes.map((n) => (n.id === "top-right" ? { ...n, out: { x: 204, y: 0 } } : n));
    const near = { ...square, nodes };
    const at = { x: 511, y: 20 };
    expect(hitNode(near, "top-right", view, { at, pointerType: "touch" })?.part).toBe("node");
    expect(hitNode(near, "top-right", view, { at: { x: 517, y: 20 }, pointerType: "touch" })?.part).toBe(
      "out",
    );
  });
});

describe("toScreen and toCanvas", () => {
  it("undo each other", () => {
    expect(toCanvas(view, toScreen(view, { x: 12.5, y: -3 }))).toEqual({ x: 12.5, y: -3 });
  });
});
