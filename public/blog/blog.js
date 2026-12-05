// Small SVG charts for the blog posts. Each post passes bins of repos; a tap on a bar lists the bar's repos.
const NS = "http://www.w3.org/2000/svg";
const fmt = n => n.toLocaleString("en-US");
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };

export function bars(root, bins, { note, hi = () => false, line = r => `${fmt(r.s)} stars` } = {}) {
  root.querySelector("svg")?.remove();
  root.querySelector(".pick")?.remove();
  const W = 640, H = 240, top = 24, bottom = 40, max = Math.max(...bins.map(b => b.repos.length));
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": bins.map(b => `${b.label}: ${b.repos.length}`).join(", ") });
  root.appendChild(svg);
  const bw = W / bins.length, pick = document.createElement("div");
  pick.className = "pick"; pick.hidden = true; root.appendChild(pick);
  bins.forEach((b, i) => {
    const h = max ? (H - top - bottom) * b.repos.length / max : 0, x = i * bw + 4, y = H - bottom - h;
    const r = el("rect", { x, y, width: bw - 8, height: Math.max(h, 1), rx: 3, class: "bar" + (hi(b, i) ? " hi" : ""), tabindex: 0 }, svg);
    el("text", { x: x + (bw - 8) / 2, y: y - 6, "text-anchor": "middle" }, svg).textContent = b.repos.length;
    el("text", { x: x + (bw - 8) / 2, y: H - bottom + 22, "text-anchor": "middle" }, svg).textContent = b.label;
    const show = () => {
      svg.querySelectorAll(".bar").forEach(e => e.classList.remove("on")); r.classList.add("on");
      const list = [...b.repos].sort((p, q) => q.s - p.s);
      pick.hidden = false;
      pick.innerHTML = `<h4>${b.label}: ${list.length} repos</h4><ol></ol>`;
      for (const x of list.slice(0, 12)) {
        const li = document.createElement("li");
        li.innerHTML = `<a href="https://github.com/${x.r}"></a> <span class="n"></span>`;
        li.firstChild.textContent = x.r; li.lastChild.textContent = line(x);
        pick.querySelector("ol").appendChild(li);
      }
      if (list.length > 12) pick.insertAdjacentHTML("beforeend", `<p class="n">and ${list.length - 12} more in <a href="data.json">data.json</a></p>`);
    };
    r.addEventListener("click", show);
    r.addEventListener("keydown", e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), show()));
  });
  if (note) el("text", { x: 0, y: H - 4 }, svg).textContent = note;
}

export function line(root, pts, { xLabel = d => d, yLabel = v => v }) {
  const W = 640, H = 240, l = 50, b = 34, t = 12;
  const xs = pts.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const X = v => l + (W - l - 8) * (v - x0) / (x1 - x0), Y = v => t + (H - t - b) * (1 - v);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": root.dataset.label || "" }, root);
  for (const v of [0, 0.5, 1]) { el("line", { x1: l, x2: W - 8, y1: Y(v), y2: Y(v), class: "grid" }, svg); el("text", { x: l - 6, y: Y(v) + 4, "text-anchor": "end" }, svg).textContent = yLabel(v); }
  for (const v of xs.filter(v => v % 7 === 0)) el("text", { x: X(v), y: H - b + 22, "text-anchor": "middle" }, svg).textContent = xLabel(v);
  el("path", { class: "line", d: pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("") }, svg);
}
export { fmt };
