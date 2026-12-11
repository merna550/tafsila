/**
 * The canvas runtime, as source text to run inside the page.
 *
 * A `*.dc.html` board is written for the design-canvas tool: it wraps its markup in
 * `<x-dc>`/`<helmet>`, reads values through `{{...}}`, repeats children with `<sc-for>`
 * and pulls in other boards with `<dc-import>`. None of that means anything to a browser
 * on its own, so a plain screenshot of a board file is an empty page.
 *
 * This string is evaluated in the page by `shoot-canvas.mjs`. It takes the parsed sources
 * of every board (so `<dc-import>` can resolve), expands the markup in place, lifts
 * `<helmet>` into `<head>` and unwraps `<x-dc>`. It is text rather than a function because
 * it runs in the page, not in Node, and because it is one self-contained unit there.
 */
export const DC_RUNTIME = `(boardSources) => {
  // --- read a dotted path out of a scope chain: {{r.name}} -> scopes[n].r.name
  const look = (expr, scopes) => {
    const path = expr.trim().split(".");
    for (let i = scopes.length - 1; i >= 0; i--) {
      let v = scopes[i];
      let ok = true;
      for (const key of path) {
        if (v != null && key in Object(v)) v = v[key];
        else { ok = false; break; }
      }
      if (ok) return v;
    }
    return undefined;
  };

  const TOKEN = /\\{\\{([^{}]+)\\}\\}/g;
  const fill = (text, scopes) =>
    text.replace(TOKEN, (m, expr) => {
      const v = look(expr, scopes);
      return v === undefined || v === null ? "" : String(v);
    });
  const isWholeToken = (text) => /^\\s*\\{\\{[^{}]+\\}\\}\\s*$/.test(text);

  // --- build the props object a board sees: data-props defaults, then the import's attributes
  const propsFor = (spec, attrs) => {
    const props = {};
    for (const [k, v] of Object.entries(spec || {})) {
      if (k.startsWith("$")) continue;
      if (v && typeof v === "object" && "default" in v) props[k] = v.default;
    }
    return Object.assign(props, attrs || {});
  };

  // --- run a board's renderVals() to get its data
  const valsFor = (src, props) => {
    const code = src.script;
    if (!code) return {};
    try {
      const Base = class { constructor(p) { this.props = p; } renderVals() { return {}; } };
      const factory = new Function("DCLogic", code + "; return Component;");
      const Component = factory(Base);
      const inst = new Component(props);
      inst.props = props;
      return inst.renderVals() || {};
    } catch (e) {
      console.error("renderVals failed: " + (e && e.message));
      return {};
    }
  };

  // --- expand one subtree: sc-for, sc-if, dc-import, then {{}} in attributes and text
  const expand = (node, scopes, depth) => {
    if (depth > 12) return;
    const kids = Array.from(node.childNodes);
    for (const child of kids) {
      if (child.nodeType === 3) {                      // text
        if (child.nodeValue.includes("{{")) child.nodeValue = fill(child.nodeValue, scopes);
        continue;
      }
      if (child.nodeType !== 1) continue;              // comments etc
      const tag = child.tagName.toLowerCase();

      if (tag === "sc-for") {
        const listExpr = (child.getAttribute("list") || "").replace(/^\\s*\\{\\{|\\}\\}\\s*$/g, "");
        const as = child.getAttribute("as") || "item";
        const list = look(listExpr, scopes);
        const tpl = Array.from(child.children);
        const frag = document.createDocumentFragment();
        if (Array.isArray(list)) {
          list.forEach((row, i) => {
            for (const t of tpl) {
              const clone = t.cloneNode(true);
              frag.appendChild(clone);
              expand(clone, scopes.concat([{ [as]: row, ["$index"]: i }]), depth + 1);
              // the clone's own attributes/text need the new scope too
              applySelf(clone, scopes.concat([{ [as]: row, ["$index"]: i }]));
            }
          });
        }
        child.replaceWith(frag);
        continue;
      }

      if (tag === "sc-if") {
        const condExpr = (child.getAttribute("cond") || child.getAttribute("test") || "")
          .replace(/^\\s*\\{\\{|\\}\\}\\s*$/g, "");
        const keep = !!look(condExpr, scopes);
        if (keep) {
          const frag = document.createDocumentFragment();
          for (const t of Array.from(child.children)) {
            frag.appendChild(t);
          }
          const placed = Array.from(frag.children);
          child.replaceWith(frag);
          for (const p of placed) { applySelf(p, scopes); expand(p, scopes, depth + 1); }
        } else {
          child.remove();
        }
        continue;
      }

      if (tag === "dc-import") {
        const name = child.getAttribute("name");
        const src = boardSources[name];
        if (!src) {
          // surfaced as a console error, which shoot-canvas.mjs prints as a warning
          console.error("dc-import: no board named " + name);
          child.remove();
          continue;
        }
        const attrs = {};
        for (const a of Array.from(child.attributes)) {
          if (a.name === "name" || a.name.startsWith("hint-")) continue;
          attrs[a.name] = a.value;
        }
        const props = propsFor(src.propsSpec, attrs);
        const vals = valsFor(src, props);
        const holder = document.createElement("div");
        holder.innerHTML = src.body;
        const placed = Array.from(holder.children);
        const frag = document.createDocumentFragment();
        for (const p of placed) frag.appendChild(p);
        child.replaceWith(frag);
        for (const p of placed) {
          applySelf(p, [{ props }, vals]);
          expand(p, [{ props }, vals], depth + 1);
        }
        continue;
      }

      applySelf(child, scopes);
      expand(child, scopes, depth + 1);
    }
  };

  // --- {{}} inside this element's own attributes
  const applySelf = (el, scopes) => {
    if (el.nodeType !== 1) return;
    for (const a of Array.from(el.attributes || [])) {
      if (!a.value.includes("{{")) continue;
      // a bare {{x}} on a boolean attribute is a boolean, not a string
      if (isWholeToken(a.value) && ["checked", "disabled", "selected", "hidden", "readonly"].includes(a.name)) {
        const v = look(a.value.replace(/^\\s*\\{\\{|\\}\\}\\s*$/g, ""), scopes);
        if (v) el.setAttribute(a.name, "");
        else el.removeAttribute(a.name);
        continue;
      }
      el.setAttribute(a.name, fill(a.value, scopes));
    }
  };

  // ---- entry: the page already holds the board's own markup under <x-dc>
  const self = window.__dcSelf;
  const props = propsFor(self.propsSpec, {});
  const vals = valsFor(self, props);
  const root = document.querySelector("x-dc") || document.body;
  const scopes = [{ props }, vals];
  for (const c of Array.from(root.children)) { applySelf(c, scopes); expand(c, scopes, 0); }

  // unwrap <x-dc> so it imposes no box of its own
  if (root.tagName && root.tagName.toLowerCase() === "x-dc") {
    const frag = document.createDocumentFragment();
    while (root.firstChild) frag.appendChild(root.firstChild);
    root.replaceWith(frag);
  }
  document.querySelectorAll("helmet").forEach((h) => {
    document.head.insertAdjacentHTML("beforeend", h.innerHTML);
    h.remove();
  });
  return true;
}`;
