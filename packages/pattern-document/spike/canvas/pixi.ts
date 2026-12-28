import { Application, Container, Graphics, Sprite, Texture } from "pixi.js";
import { bench, fit, move, scene, VIEW, type P } from "./scene";
(window as any).go = (count: number) => {
  const s = scene(count);
  const k = fit(s);
  return bench(async () => {
    const app = new Application();
    await app.init({
      width: VIEW.w,
      height: VIEW.h,
      background: "#fff",
      antialias: true,
      autoStart: false,
      preference: "webgl",
    });
    document.getElementById("root")!.appendChild(app.canvas);
    const world = new Container();
    app.stage.addChild(world);
    world.scale.set(k);
    const paint = (g: Graphics, p: P, z: number): void => {
      const n = p.nodes;
      g.clear().moveTo(n[0]!.x, n[0]!.y);
      n.forEach((a, i) => {
        const b = n[(i + 1) % n.length]!;
        g.bezierCurveTo(a.ox, a.oy, b.ix, b.iy, b.x, b.y);
      });
      g.closePath()
        .fill("#eeeeff")
        .stroke({ width: 2 / z, color: "#222233" });
    };
    const gs = s.map((p) => {
      const g = new Graphics();
      paint(g, p, k);
      world.addChild(g);
      return g;
    });
    const dots = s.map((p) =>
      p.nodes.map((n) => {
        const q = new Sprite(Texture.WHITE);
        q.tint = 0x4338ca;
        q.anchor.set(0.5);
        q.width = q.height = 9 / k;
        q.position.set(n.x, n.y);
        world.addChild(q);
        return q;
      }),
    );
    app.render();
    const n = s[0]!.nodes[3]!;
    let z0 = k;
    return {
      drag(x, y) {
        move(n, x, y);
        paint(gs[0]!, s[0]!, z0);
        dots[0]![3]!.position.set(n.x, n.y);
        app.render();
      },
      view(z, x, y) {
        if (z !== z0) {
          z0 = z;
          for (const g of dots) for (const q of g) q.width = q.height = 9 / z;
        }
        world.scale.set(z);
        world.position.set(x, y);
        app.render();
      },
    };
  }, k);
};
