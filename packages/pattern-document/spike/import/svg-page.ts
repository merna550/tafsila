/** SVG import: DOMParser reads the file as data; only path numbers leave this function. */
import svgpath from "svgpath";
const MM: Record<string, number> = { mm: 1, cm: 10, in: 25.4, px: 25.4 / 96, pt: 25.4 / 72, "": 25.4 / 96 };
(window as any).readSvg = (text: string) => {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  if (doc.querySelector("parsererror")) throw new Error("IMPORT_NOT_SVG");
  const root = doc.documentElement;
  const [n, unit] = /^([\d.]+)([a-z]*)$/.exec(root.getAttribute("width") ?? "")!.slice(1) as [string, string];
  const box = (root.getAttribute("viewBox") ?? "").split(/[\s,]+/).map(Number);
  const k = (Number(n) * MM[unit]!) / box[2]!;
  const out: { layer: string; d: string }[] = [];
  for (const el of root.querySelectorAll("path")) {
    let p = svgpath(el.getAttribute("d") ?? "");
    let layer = "";
    for (let e: Element | null = el; e; e = e.parentElement) {
      const t = e.getAttribute("transform");
      if (t) p = p.transform(t);
      layer ||= e.getAttribute("data-layer") ?? e.getAttribute("class") ?? "";
    }
    out.push({ layer, d: p.scale(k).abs().unshort().unarc().toString() });
  }
  return { k, scripts: root.querySelectorAll("script,foreignObject").length, paths: out };
};
