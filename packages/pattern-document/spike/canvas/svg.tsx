import { memo, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { bench, d, fit, move, scene, VIEW, type P } from "./scene";
const Piece = memo(({ p, k }: { p: P; k: number }): ReactElement => (
  <g>
    <path id={`p${k}`} d={d(p)} fill="#eef" stroke="#223" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    {p.nodes.map((n, i) => (
      <path
        key={i}
        id={`n${k}-${i}`}
        role="button"
        tabIndex={-1}
        aria-label={`نقطة ${i + 1}`}
        d={`M${n.x} ${n.y}h0`}
        stroke="#4338ca"
        strokeWidth={9}
        strokeLinecap="square"
        vectorEffect="non-scaling-stroke"
      />
    ))}
  </g>
));
(window as any).go = (count: number) => {
  const s = scene(count);
  const k = fit(s);
  return bench(() => {
    flushSync(() =>
      createRoot(document.getElementById("root")!).render(
        <svg width={VIEW.w} height={VIEW.h}>
          <g id="view" transform={`scale(${k})`}>
            {s.map((p, i) => (
              <Piece key={i} p={p} k={i} />
            ))}
          </g>
        </svg>,
      ),
    );
    const path = document.getElementById("p0")!;
    const node = document.getElementById("n0-3")!;
    const view = document.getElementById("view")!;
    const n = s[0]!.nodes[3]!;
    return {
      drag(x, y) {
        move(n, x, y);
        path.setAttribute("d", d(s[0]!));
        node.setAttribute("d", `M${n.x} ${n.y}h0`);
      },
      view(z, x, y) {
        view.setAttribute("transform", `translate(${x} ${y}) scale(${z})`);
      },
    };
  }, k);
};
