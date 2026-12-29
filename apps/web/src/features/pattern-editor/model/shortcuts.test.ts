import { describe, expect, it } from "vitest";
import { shortcutOf, type KeyInfo } from "./shortcuts";

const press = (code: string, more: Partial<KeyInfo> = {}): KeyInfo => ({
  code,
  key: code,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...more,
});

describe("shortcutOf", () => {
  it("reads letters by their place, so the Arabic layout works", () => {
    expect(shortcutOf(press("KeyV", { key: "ر" }))).toEqual({ type: "tool", tool: "select" });
    expect(shortcutOf(press("KeyA", { key: "ش" }))).toEqual({ type: "tool", tool: "nodes" });
  });

  it("knows undo and both ways to redo, on Windows and on a Mac", () => {
    for (const held of [{ ctrlKey: true }, { metaKey: true }]) {
      expect(shortcutOf(press("KeyZ", held))).toEqual({ type: "undo" });
      expect(shortcutOf(press("KeyZ", { ...held, shiftKey: true }))).toEqual({ type: "redo" });
      expect(shortcutOf(press("KeyY", held))).toEqual({ type: "redo" });
    }
  });

  it("saves with Ctrl+S or Cmd+S on any layout", () => {
    expect(shortcutOf(press("KeyS", { key: "س", ctrlKey: true }))).toEqual({ type: "save" });
    expect(shortcutOf(press("KeyS", { metaKey: true }))).toEqual({ type: "save" });
    expect(shortcutOf(press("KeyS", { ctrlKey: true, shiftKey: true }))).toBeNull();
  });

  it("moves 1 mm with an arrow and 10 mm with Shift", () => {
    expect(shortcutOf(press("ArrowRight"))).toEqual({ type: "nudge", dx: 1, dy: 0 });
    expect(shortcutOf(press("ArrowUp", { shiftKey: true }))).toEqual({ type: "nudge", dx: 0, dy: -10 });
  });

  it("leaves the browser its own keys", () => {
    expect(shortcutOf(press("KeyA", { ctrlKey: true }))).toBeNull();
    expect(shortcutOf(press("ArrowLeft", { altKey: true }))).toBeNull();
    expect(shortcutOf(press("KeyQ"))).toBeNull();
  });
});
