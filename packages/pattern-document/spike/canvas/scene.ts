/** The scene each canvas library draws: closed pieces of 50 nodes with curves, every node visible. */
export interface N {
  x: number;
  y: number;
  ix: number;
  iy: number;
  ox: number;
  oy: number;
}
export interface P {
  nodes: N[];
}
export const VIEW = { w: 1100, h: 760 };
export function scene(count: number): P[] {
  const per = 50;
  const pieces = Math.max(1, Math.round(count / per));
  const cols = Math.ceil(Math.sqrt(pieces * 1.4));
  return Array.from({ length: pieces }, (_, k) => {
    const cx = 260 + (k % cols) * 460;
    const cy = 260 + Math.floor(k / cols) * 460;
    const nodes = Array.from({ length: per }, (_, i): N => {
      const a = (i / per) * 2 * Math.PI;
      const r = 170 + 30 * Math.sin(a * 5 + k);
      const [x, y] = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      const [tx, ty] = [-Math.sin(a) * 7, Math.cos(a) * 7];
      return { x, y, ix: x - tx, iy: y - ty, ox: x + tx, oy: y + ty };
    });
    return { nodes };
  });
}
export const fit = (p: P[]): number =>
  Math.min(
    VIEW.w / Math.max(...p.flatMap((q) => q.nodes.map((n) => n.x + 60))),
    VIEW.h / Math.max(...p.flatMap((q) => q.nodes.map((n) => n.y + 60))),
  );
export function d(p: P): string {
  const n = p.nodes;
  let s = `M${n[0]!.x} ${n[0]!.y}`;
  for (let i = 0; i < n.length; i += 1) {
    const a = n[i]!;
    const b = n[(i + 1) % n.length]!;
    s += `C${a.ox} ${a.oy} ${b.ix} ${b.iy} ${b.x} ${b.y}`;
  }
  return `${s}Z`;
}
export function move(n: N, dx: number, dy: number): void {
  n.x += dx;
  n.ix += dx;
  n.ox += dx;
  n.y += dy;
  n.iy += dy;
  n.oy += dy;
}
/** What a page gives the bench. */
export interface Rig {
  drag(dx: number, dy: number): void;
  view(k: number, x: number, y: number): void;
}
type Stats = { p50: number; p95: number };
const stats = (v: number[]): Stats => {
  const s = [...v].sort((a, b) => a - b);
  return { p50: s[Math.floor(s.length * 0.5)]!, p95: s[Math.floor(s.length * 0.95)]! };
};
/** Runs `step` once per frame; `gap` is frame to frame, `busy` is script, style, layout and paint of one frame. */
async function run(step: (i: number) => void, frames = 150): Promise<{ gap: Stats; busy: Stats }> {
  const gaps: number[] = [];
  const busy: number[] = [];
  let last = 0;
  for (let i = 0; i < frames; i += 1)
    await new Promise<void>((done) =>
      requestAnimationFrame((t) => {
        const start = performance.now();
        if (i > 10) gaps.push(t - last);
        last = t;
        step(i);
        const c = new MessageChannel();
        c.port1.onmessage = () => {
          if (i > 10) busy.push(performance.now() - start);
          done();
        };
        c.port2.postMessage(0);
      }),
    );
  return { gap: stats(gaps), busy: stats(busy) };
}
export async function bench(make: () => Promise<Rig> | Rig, k: number): Promise<unknown> {
  const t = performance.now();
  const rig = await make();
  await new Promise((r) =>
    requestAnimationFrame(() => {
      const c = new MessageChannel();
      c.port1.onmessage = r;
      c.port2.postMessage(0);
    }),
  );
  const first = performance.now() - t;
  const drag = await run((i) => rig.drag(Math.sin(i / 5) * 3, Math.cos(i / 7) * 3));
  const pan = await run((i) => rig.view(k, Math.sin(i / 10) * 80, Math.cos(i / 10) * 60));
  const zoom = await run((i) => rig.view(k * (1.5 + Math.sin(i / 12)), -100, -100));
  return { first, drag, pan, zoom };
}
