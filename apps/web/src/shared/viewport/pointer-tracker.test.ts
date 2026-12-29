import { describe, expect, it, vi } from "vitest";
import { createPointerTracker, type DragSession, type PressStart } from "./pointer-tracker";
import type { Viewport } from "./types";

const press = (x: number, y: number, more: Partial<PressStart> = {}): PressStart => ({
  pointerId: 1,
  pointerType: "mouse",
  at: { x, y },
  target: null,
  pans: false,
  ...more,
});

// A tracker with a view that starts at zoom 1, and spies on its calls.
const setup = (pansAlways: boolean, session: DragSession | null = null) => {
  let view: Viewport = { zoom: 1, tx: 0, ty: 0 };
  const tap = vi.fn();
  const claim = vi.fn(() => session);
  const tracker = createPointerTracker({
    apply: (change) => (view = change(view)),
    tap,
    claim,
    pansAlways: () => pansAlways,
  });
  return { tracker, tap, claim, view: () => view };
};
const spySession = () => ({ move: vi.fn(), end: vi.fn(), cancel: vi.fn() });

describe("createPointerTracker", () => {
  it("pans with one pointer in the viewer and reports a still press as a tap", () => {
    const { tracker, tap, view } = setup(true);
    tracker.down(press(10, 10));
    tracker.move({ ...press(40, 15) });
    tracker.up(1, false);
    expect(view()).toEqual({ zoom: 1, tx: 30, ty: 5 });
    expect(tap).not.toHaveBeenCalled();
    tracker.down(press(10, 10));
    tracker.up(1, false);
    expect(tap).toHaveBeenCalledWith(null, { x: 10, y: 10 }, "mouse");
  });

  it("gives a claimed press its moves after the slop, then its end", () => {
    const session = spySession();
    const { tracker, tap, view } = setup(false, session);
    tracker.down(press(10, 10));
    tracker.move(press(12, 10));
    expect(session.move).not.toHaveBeenCalled();
    tracker.move(press(30, 10));
    tracker.up(1, false);
    expect(session.move).toHaveBeenCalledExactlyOnceWith({ x: 30, y: 10 });
    expect(session.end).toHaveBeenCalledOnce();
    expect(tap).not.toHaveBeenCalled();
    expect(view().tx).toBe(0);
  });

  it("cancels a claimed press that was a tap, and still reports the tap", () => {
    const session = spySession();
    const { tracker, tap } = setup(false, session);
    tracker.down(press(10, 10));
    tracker.up(1, false);
    expect(session.cancel).toHaveBeenCalledOnce();
    expect(tap).toHaveBeenCalledOnce();
  });

  it("turns a drag into a pinch when a second finger comes down", () => {
    const session = spySession();
    const { tracker, view } = setup(false, session);
    tracker.down(press(100, 100, { pointerType: "touch" }));
    tracker.move(press(120, 100, { pointerType: "touch" }));
    tracker.down(press(220, 100, { pointerId: 2, pointerType: "touch" }));
    expect(session.cancel).toHaveBeenCalledOnce();
    tracker.move(press(320, 100, { pointerId: 2, pointerType: "touch" }));
    expect(view().zoom).toBe(2);
    tracker.up(2, false);
    tracker.up(1, false);
    expect(session.end).not.toHaveBeenCalled();
  });

  it("ignores a palm while the pen draws", () => {
    const session = spySession();
    const { tracker } = setup(false, session);
    tracker.down(press(100, 100, { pointerType: "pen" }));
    expect(tracker.down(press(300, 300, { pointerId: 2, pointerType: "touch" }))).toBe(false);
    expect(session.cancel).not.toHaveBeenCalled();
  });

  it("pans with Space or the middle button without offering the press or tapping", () => {
    const { tracker, claim, tap, view } = setup(false, spySession());
    tracker.down(press(0, 0, { pans: true }));
    tracker.move(press(20, 0));
    tracker.up(1, false);
    expect(view().tx).toBe(20);
    expect(claim).not.toHaveBeenCalled();
    expect(tap).not.toHaveBeenCalled();
  });

  it("leaves the view alone for an unclaimed press in the editor", () => {
    const { tracker, view } = setup(false);
    tracker.down(press(0, 0));
    tracker.move(press(50, 50));
    tracker.up(1, true);
    expect(view()).toEqual({ zoom: 1, tx: 0, ty: 0 });
  });
});
