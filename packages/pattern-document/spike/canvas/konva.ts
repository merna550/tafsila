import Konva from "konva/lib/Core";
import { Path } from "konva/lib/shapes/Path";
import { Rect } from "konva/lib/shapes/Rect";
import { bench, d, fit, move, scene, VIEW } from "./scene";
(window as any).go = (count: number) => {
  const s = scene(count);
  const k = fit(s);
  return bench(() => {
    const stage = new Konva.Stage({ container: "root", width: VIEW.w, height: VIEW.h } as any);
    const layer = new Konva.Layer();
    stage.add(layer);
    stage.scale({ x: k, y: k });
    const paths = s.map((p) => {
      const q = new Path({
        data: d(p),
        fill: "#eef",
        stroke: "#223",
        strokeWidth: 2,
        strokeScaleEnabled: false,
      });
      layer.add(q);
      return q;
    });
    const size = 9;
    const rects = s.map((p) =>
      p.nodes.map((n) => {
        const r = new Rect({
          x: n.x,
          y: n.y,
          width: size,
          height: size,
          offsetX: size / 2,
          offsetY: size / 2,
          scaleX: 1 / k,
          scaleY: 1 / k,
          fill: "#4338ca",
        });
        layer.add(r);
        return r;
      }),
    );
    layer.draw();
    const n = s[0]!.nodes[3]!;
    return {
      drag(x, y) {
        move(n, x, y);
        paths[0]!.data(d(s[0]!));
        rects[0]![3]!.position({ x: n.x, y: n.y });
        layer.draw();
      },
      view(z, x, y) {
        if (z !== stage.scaleX()) for (const g of rects) for (const r of g) r.scale({ x: 1 / z, y: 1 / z });
        stage.scale({ x: z, y: z });
        stage.position({ x, y });
        layer.draw();
      },
    };
  }, k);
};
