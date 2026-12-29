/** Turns pointer events into taps, pans, pinches and drags; no React and no DOM, so every rule is a unit test (issue #550). */
import type { PxPoint, Viewport } from "./types";
import { panBy, pinch, type TouchPair } from "./viewport";

/** Movement in pixels below which a press and release still counts as a tap. */
export const TAP_SLOP_PX = 6;

/** Called when a press ends without moving: the element it started on, where, in container pixels, and what pressed. */
export type TapHandler = (target: EventTarget | null, at: PxPoint, pointerType: string) => void;

/** One pointer event, reduced to what the rules read. */
export interface PointerSample {
  /** Id of the finger, pen or mouse. */
  readonly pointerId: number;
  /** What kind of pointer it is. */
  readonly pointerType: string;
  /** Position in container pixels. */
  readonly at: PxPoint;
}

/** The start of a press. */
export interface PressStart extends PointerSample {
  /** The element under the pointer. */
  readonly target: EventTarget | null;
  /** True for the middle button or while Space is held: this press moves the view and nothing else. */
  readonly pans: boolean;
}

/** A drag the screen took over from the view, for example of a node. */
export interface DragSession {
  /** The pointer moved, in container pixels; first called when the press is no longer a tap. */
  move(at: PxPoint): void;
  /** The drag ended at its last place. */
  end(): void;
  /** The press was a tap, or a second finger made it a pinch: undo what `move` showed. */
  cancel(): void;
}

/** What the tracker calls. */
export interface TrackerActions {
  /** Changes the view. */
  apply(change: (vp: Viewport) => Viewport): void;
  /** Reports a tap. */
  tap: TapHandler;
  /** Offers a press to the screen; null leaves it to the view. */
  claim(press: PressStart): DragSession | null;
  /** True when a press on its own moves the view, as in the viewer. */
  pansAlways(): boolean;
}

/** The press of the first pointer. */
interface Press extends PressStart {
  moved: boolean;
  session: DragSession | null;
}

/** The rules, fed with pointer events. */
export interface PointerTracker {
  /** A pointer went down; returns false when it is ignored. */
  down(press: PressStart): boolean;
  /** A pointer moved. */
  move(sample: PointerSample): void;
  /** A pointer went up, or was cancelled by the browser. */
  up(pointerId: number, isCancelled: boolean): void;
}

/**
 * Creates the rules: one pointer taps, drags or pans; two pinch, which also moves the view.
 *
 * @param actions - What to call.
 * @returns The tracker.
 */
export function createPointerTracker(actions: TrackerActions): PointerTracker {
  const pointers = new Map<number, PxPoint>();
  let press: Press | null = null;

  /**
   * Moves two fingers.
   *
   * @param sample - The finger that moved.
   * @param ids - The two fingers.
   */
  function movePair(sample: PointerSample, ids: readonly number[]): void {
    const before = ids.map((id) => pointers.get(id)!) as unknown as TouchPair;
    pointers.set(sample.pointerId, sample.at);
    const after = ids.map((id) => pointers.get(id)!) as unknown as TouchPair;
    actions.apply((vp) => pinch(vp, before, after));
  }

  /**
   * Moves the only pointer: the drag when one was claimed, else the view.
   *
   * @param current - The press.
   * @param before - Where the pointer was.
   * @param at - Where it is.
   */
  function moveOne(current: Press, before: PxPoint, at: PxPoint): void {
    if (Math.hypot(at.x - current.at.x, at.y - current.at.y) > TAP_SLOP_PX) current.moved = true;
    if (current.session) {
      if (current.moved) current.session.move(at);
    } else if (current.pans || actions.pansAlways()) {
      actions.apply((vp) => panBy(vp, at.x - before.x, at.y - before.y));
    }
  }

  /**
   * Ends a press that was not cancelled: a drag stays, a still press is a tap.
   *
   * @param current - The press.
   */
  function finish(current: Press): void {
    if (current.moved) {
      current.session?.end();
      return;
    }
    current.session?.cancel();
    if (!current.pans) actions.tap(current.target, current.at, current.pointerType);
  }

  return {
    down(start) {
      // A palm on the screen must not end what the pen is drawing.
      if (press?.pointerType === "pen" && start.pointerType === "touch") return false;
      pointers.set(start.pointerId, start.at);
      if (pointers.size > 1) {
        press?.session?.cancel();
        if (press) Object.assign(press, { moved: true, session: null });
        return true;
      }
      press = { ...start, moved: false, session: start.pans ? null : actions.claim(start) };
      return true;
    },
    move(sample) {
      const before = pointers.get(sample.pointerId);
      if (!before) return;
      const ids = [...pointers.keys()].slice(0, 2);
      if (ids.length === 2) {
        if (ids.includes(sample.pointerId)) movePair(sample, ids);
        return;
      }
      pointers.set(sample.pointerId, sample.at);
      if (press) moveOne(press, before, sample.at);
    },
    up(pointerId, isCancelled) {
      if (!pointers.delete(pointerId) || pointers.size > 0 || !press) return;
      if (isCancelled) press.session?.cancel();
      else finish(press);
      press = null;
    },
  };
}
