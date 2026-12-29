/** Shapes of the zoom and pan code shared by the pattern viewer and the pattern editor. */

/** A point or size in screen pixels. */
export interface PxPoint {
  /** Horizontal pixels. */
  readonly x: number;
  /** Vertical pixels. */
  readonly y: number;
}

/** Container size in pixels. */
export interface PxSize {
  /** Width in pixels. */
  readonly width: number;
  /** Height in pixels. */
  readonly height: number;
}

/** A rectangle on the sheet, in mm. */
export interface MmBox {
  /** Left. */
  readonly x: number;
  /** Top. */
  readonly y: number;
  /** Width. */
  readonly widthMm: number;
  /** Height. */
  readonly heightMm: number;
}

/** Zoom and pan: a sheet point (mm) lands at `mm * zoom + (tx, ty)` pixels. */
export interface Viewport {
  /** Pixels per mm. */
  readonly zoom: number;
  /** Horizontal shift in pixels. */
  readonly tx: number;
  /** Vertical shift in pixels. */
  readonly ty: number;
}
