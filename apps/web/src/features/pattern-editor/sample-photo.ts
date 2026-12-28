/** A synthetic photo with known real sizes: a paper piece, an A4 sheet and four marks 60 x 50 cm apart, seen at an angle. */
import { project, type Matrix3 } from "@tafsila/pattern-document";

/** Size of the photo, px. */
export const PHOTO = { width: 1600, height: 1200 };
/** Table mm to photo pixels: a phone held about 15 degrees off straight down. */
const CAMERA: Matrix3 = [1.95, 0.11, 130, -0.06, 1.86, 110, 0.00004, 0.00026, 1];
/** Rectangles whose corners can calibrate the photo, clockwise from the top left, mm. */
export const REFERENCES = {
  a4: { x: 20, y: 120, width: 210, height: 297 },
  marks: { x: 5, y: 5, width: 600, height: 500 },
} as const;
/** Name of a reference. */
export type ReferenceKind = keyof typeof REFERENCES;
/** Ends of a line of known length on the piece: 400 mm. */
export const KNOWN_LINE = [
  { x: 270, y: 60 },
  { x: 270, y: 460 },
] as const;

/** Corners of a reference in the photo, px. */
export function cornersOf(kind: ReferenceKind): { x: number; y: number }[] {
  const { x, y, width, height } = REFERENCES[kind];
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ].map((p) => project(CAMERA, p));
}

/** Pixel of a table point. */
export function pixelOf(mm: { x: number; y: number }): { x: number; y: number } {
  return project(CAMERA, mm);
}

/** Draws the photo in the browser. */
export function drawSamplePhoto(): string {
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO.width;
  canvas.height = PHOTO.height;
  const g = canvas.getContext("2d")!;
  const shape = (points: { x: number; y: number }[], fill: string): void => {
    g.beginPath();
    points.map(pixelOf).forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  g.fillStyle = "#c4b59d";
  g.fillRect(0, 0, PHOTO.width, PHOTO.height);
  const { x, y, width: w, height: h } = REFERENCES.a4;
  shape(
    [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
    ],
    "#fbfaf7",
  );
  const armhole = Array.from({ length: 20 }, (_, i) => {
    const t = i / 19;
    return { x: 520 - 70 * Math.sin(Math.PI * t) - 0 * t, y: 90 + 130 * t };
  });
  shape(
    [{ x: 270, y: 60 }, { x: 330, y: 40 }, ...armhole, { x: 530, y: 460 }, { x: 270, y: 460 }],
    "#e3cd9c",
  );
  g.strokeStyle = "#b42318";
  g.lineWidth = 3;
  for (const c of cornersOf("marks")) {
    g.beginPath();
    g.moveTo(c.x - 16, c.y);
    g.lineTo(c.x + 16, c.y);
    g.moveTo(c.x, c.y - 16);
    g.lineTo(c.x, c.y + 16);
    g.stroke();
  }
  return canvas.toDataURL("image/jpeg", 0.9);
}
