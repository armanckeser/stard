// Stard blog charts: inline SVG drawn at the figure's real width, so 11px labels stay 11px on a phone.
// Every chart takes the <figure> it lives in; hover shows a tip, a tap lists repos, "Table" holds the numbers.
const NS = "http://www.w3.org/2000/svg";
export const fmt = n => Math.round(n).toLocaleString("en-US");
export const med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
export const load = async () => (await fetch("data.json")).json();
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const el = (tag, attrs, parent, text) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  parent && parent.appendChild(e);
  return e;
};
const short = n => n >= 1e6 ? +(n / 1e6).toFixed(1) + "M" : n >= 1e3 ? +(n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + "k" : String(n);
export { short };

// Scales
const lin = (d0, d1, r0, r1) => v => r0 + (r1 - r0) * (v - d0) / (d1 - d0 || 1);
const logs = (d0, d1, r0, r1) => { const a = Math.log10(d0), b = Math.log10(d1); return v => r0 + (r1 - r0) * (Math.log10(Math.max(v, d0)) - a) / (b - a); };

// Frame: one plot area per figure, redrawn on resize.
function frame(fig, draw) {
  const plot = fig.querySelector(".plot");
  let tip = plot.querySelector(".tip");
  if (!tip) { tip = document.createElement("div"); tip.className = "tip"; plot.appendChild(tip); }
  const api = {
    show(x, y, html) { tip.innerHTML = html; tip.classList.add("on"); const W = plot.clientWidth, w = tip.offsetWidth; tip.style.left = Math.min(Math.max(x, w / 2), W - w / 2) + "px"; tip.style.top = y + "px"; },
    hide() { tip.classList.remove("on"); },
    redraw() { last = 0; render(); },
  };
  let last = 0;
  const render = () => {
    const W = Math.round(plot.clientWidth);
    if (!W || W === last) return;
    last = W;
    plot.querySelector("svg")?.remove();
    const svg = el("svg", { role: "img", "aria-label": fig.dataset.label || fig.querySelector(".title")?.textContent || "" });
    plot.insertBefore(svg, tip);
    const H = draw(svg, W, W < 520, api);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("height", H);
  };
  new ResizeObserver(render).observe(plot);
  render();
  return api;
}

// Attach hover tip + tap action to an SVG node.
function hover(node, f, tipHtml, onTap) {
  const pos = e => { const r = node.ownerSVGElement.getBoundingClientRect(), b = node.getBoundingClientRect(); return [b.left - r.left + b.width / 2, b.top - r.top]; };
  node.addEventListener("pointerenter", () => { const [x, y] = pos(); f.show(x, y, tipHtml()); });
  node.addEventListener("pointerleave", () => f.hide());
  node.addEventListener("focus", () => { const [x, y] = pos(); f.show(x, y, tipHtml()); });
  node.addEventListener("blur", () => f.hide());
  if (onTap) {
    node.setAttribute("tabindex", 0);
    node.addEventListener("click", onTap);
    node.addEventListener("keydown", e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onTap()));
  }
}

// A list of repos under a chart, as stard repo rows linking to /repo/<owner>/<name>.
export function repoList(fig, title, repos, line, max = 4) {
  let box = fig.querySelector(".repos");
  if (!box) { box = document.createElement("ol"); box.className = "repos"; fig.querySelector(".plot").after(box); }
  const top = repos.slice(0, max);
  box.innerHTML = `<h4>${esc(title)}</h4>` + top.map(r =>
    `<li><span class="who"><a href="/repo/${esc(r.r)}">${esc(r.r)}</a>${r.d ? `<span class="d">${esc(r.d)}</span>` : ""}</span><span class="n">${esc(line(r))}</span></li>`).join("")
    + (repos.length > max ? `<li><span class="more">and ${repos.length - max} more in <a href="data.json">data.json</a></span></li>` : "");
}

// The "Table" toggle with the chart's numbers.
export function table(fig, head, rows) {
  const d = document.createElement("details");
  d.className = "data";
  const right = head.map((h, i) => rows.some(r => typeof r[i] === "number"));
  d.innerHTML = `<summary>Table</summary><div class="tw"><table><thead><tr>${head.map((h, i) => `<th${right[i] ? ' class="r"' : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${right[i] ? ' class="r"' : ""}>${esc(typeof c === "number" ? fmt(c) : c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  fig.appendChild(d);
}

// Vertical bars over bins of repos. Tap a bar for its repos.
export function histogram(fig, bins0, { line, tip = b => `<b>${b.repos.length}</b> repos · ${b.label}`, pick = 0, xTitle } = {}) {
  let on = pick, bins = bins0;
  const choose = i => { on = i; f.redraw(); const b = bins[i]; repoList(fig, `${b.label}: ${b.repos.length} repos, most stars first`, [...b.repos].sort((p, q) => q.s - p.s), line); };
  const f = frame(fig, (svg, W, sm, F) => {
    const H = sm ? 220 : 260, t = 22, bot = xTitle ? 46 : 30, max = Math.max(...bins.map(b => b.repos.length));
    const bw = W / bins.length, gap = sm ? 4 : 8, Y = lin(0, max, H - bot, t);
    el("line", { x1: 0, x2: W, y1: H - bot, y2: H - bot, class: "axis" }, svg);
    bins.forEach((b, i) => {
      const x = i * bw + gap / 2, y = Y(b.repos.length);
      const r = el("rect", { x, y, width: bw - gap, height: Math.max(H - bot - y, 1), class: "bar" + (b.a ? " a" : "") + (i === on ? " on" : "") }, svg);
      el("text", { x: x + (bw - gap) / 2, y: y - 6, "text-anchor": "middle", class: b.a ? "hl" : "lab" }, svg, b.repos.length);
      el("text", { x: x + (bw - gap) / 2, y: H - bot + 17, "text-anchor": "middle" }, svg, b.label);
      hover(r, F, () => tip(b), () => choose(i));
    });
    if (xTitle) el("text", { x: W / 2, y: H - 6, "text-anchor": "middle" }, svg, xTitle);
    return H;
  });
  if (pick != null) choose(pick);
  return { set(b) { bins = b; choose(on ?? 0); } };
}

// One line with a light area under it; hover anywhere for the value.
export function line(fig, pts, { x: xl, y: yl, tip, marks = [], yMax = 1 }) {
  const f = frame(fig, (svg, W, sm, F) => {
    const H = sm ? 220 : 270, l = 38, r = 8, t = 14, b = 28;
    const X = lin(pts[0][0], pts.at(-1)[0], l, W - r), Y = lin(0, yMax, H - b, t);
    for (const v of [0, .25, .5, .75, 1].map(k => k * yMax)) {
      el("line", { x1: l, x2: W - r, y1: Y(v), y2: Y(v), class: "grid" }, svg);
      el("text", { x: l - 6, y: Y(v) + 4, "text-anchor": "end" }, svg, yl(v));
    }
    for (const p of pts) if (p[0] % (sm ? 14 : 7) === 0) el("text", { x: X(p[0]), y: H - b + 17, "text-anchor": "middle", class: p[0] === 0 ? "hl" : null }, svg, xl(p[0]));
    const d = pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("");
    el("path", { class: "area", d: d + `L${X(pts.at(-1)[0])},${Y(0)}L${X(pts[0][0])},${Y(0)}Z` }, svg);
    el("path", { class: "ln", d }, svg);
    for (const m of marks) {
      const p = pts.find(q => q[0] === m.x);
      el("circle", { cx: X(p[0]), cy: Y(p[1]), r: 4, class: "dot a" }, svg);
      el("text", { x: X(p[0]) + (m.dx ?? 8), y: Y(p[1]) + (m.dy ?? -8), class: "lab", "text-anchor": m.anchor || "start" }, svg, m.text);
    }
    const cross = el("line", { y1: t, y2: H - b, class: "cross", visibility: "hidden" }, svg);
    const dot = el("circle", { r: 4, class: "dot", visibility: "hidden" }, svg);
    const hit = el("rect", { x: l, y: t, width: W - l - r, height: H - t - b, class: "hit" }, svg);
    const move = e => {
      const rect = svg.getBoundingClientRect(), mx = (e.clientX - rect.left) * W / rect.width;
      const p = pts.reduce((a, q) => Math.abs(X(q[0]) - mx) < Math.abs(X(a[0]) - mx) ? q : a);
      cross.setAttribute("x1", X(p[0])); cross.setAttribute("x2", X(p[0])); cross.setAttribute("visibility", "visible");
      dot.setAttribute("cx", X(p[0])); dot.setAttribute("cy", Y(p[1])); dot.setAttribute("visibility", "visible");
      F.show(X(p[0]) * rect.width / W, Y(p[1]) * rect.height / H, tip(p));
    };
    hit.addEventListener("pointermove", move);
    hit.addEventListener("pointerdown", move);
    hit.addEventListener("pointerleave", () => { F.hide(); cross.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); });
    return H;
  });
}

// Rows of dots on a shared x axis (one dot per repo) with a median tick per row. Tap a dot for the repo.
export function strip(fig, rows, { domain, log = false, ticks, tickFmt = short, value, tip, unit = "", onPick }) {
  const f = frame(fig, (svg, W, sm, F) => {
    const lw = sm ? 0 : 118, rh = sm ? 46 : 34, t = 8, b = 26, l = lw, r = 46;
    const H = t + rows.length * rh + b;
    const X = (log ? logs : lin)(domain[0], domain[1], l, W - r);
    for (const v of ticks) {
      el("line", { x1: X(v), x2: X(v), y1: t, y2: H - b, class: "grid" }, svg);
      el("text", { x: X(v), y: H - b + 17, "text-anchor": "middle" }, svg, tickFmt(v));
    }
    rows.forEach((row, i) => {
      const yc = t + i * rh + rh * (sm ? .66 : .5);
      if (sm) el("text", { x: 0, y: t + i * rh + 11, class: row.a ? "hl" : "lab" }, svg, row.label);
      else el("text", { x: lw - 12, y: yc + 4, "text-anchor": "end", class: row.a ? "hl" : "lab" }, svg, row.label);
      const vals = row.repos.map(value);
      row.repos.forEach((rp, j) => {
        const jitter = ((j * 7919) % 13 - 6) * (rh / 34) * 1.1;
        const c = el("circle", { cx: X(vals[j]), cy: yc + jitter, r: sm ? 2.6 : 3, class: "dot" + (row.a ? " a" : ""), "fill-opacity": .45 }, svg);
        hover(c, F, () => tip(rp), onPick && (() => onPick(rp)));
      });
      const m = med(vals);
      el("line", { x1: X(m), x2: X(m), y1: yc - rh * .36, y2: yc + rh * .36, stroke: row.a ? "var(--gold)" : "var(--ink)", "stroke-width": 2.5 }, svg);
      el("text", { x: W - r + 6, y: yc + 4, class: row.a ? "hl" : "lab" }, svg, tickFmt(m) + unit);
    });
    return H;
  });
}

// Ranked horizontal bars. Rows: {label, v, a, tip, repo}.
export function hbars(fig, rows, { valueFmt = fmt, max, onPick } = {}) {
  const f = frame(fig, (svg, W, sm, F) => {
    const lw = sm ? Math.min(W * .48, 190) : 250, rh = 26, t = 4, r = 58;
    const H = t + rows.length * rh + 4, X = lin(0, max ?? Math.max(...rows.map(x => x.v)), lw, W - r);
    rows.forEach((row, i) => {
      const y = t + i * rh;
      let lab = sm && row.label.includes("/") ? row.label.split("/")[1] : row.label;
      const lt = el("text", { x: lw - 10, y: y + rh / 2 + 4, "text-anchor": "end", class: row.a ? "hl" : "lab" }, svg, lab);
      while (lt.getComputedTextLength?.() > lw - 14 && lab.length > 6) { lab = lab.slice(0, -2); lt.textContent = lab + "…"; }
      const bar = el("rect", { x: lw, y: y + 5, width: Math.max(X(row.v) - lw, 1), height: rh - 10, class: "bar" + (row.a ? " a" : "") }, svg);
      el("text", { x: X(row.v) + 6, y: y + rh / 2 + 4, class: row.a ? "hl" : null }, svg, valueFmt(row.v));
      if (row.tip) hover(bar, F, row.tip, onPick && (() => onPick(row)));
    });
    return H;
  });
}

// Scatter of repos; `a` marks the highlighted group. Tap a dot for the repo.
export function scatter(fig, pts, { x, y, xl, yl, xTicks, yTicks, xTitle, yTitle, tip, onPick, labels = [], shade }) {
  const f = frame(fig, (svg, W, sm, F) => {
    const H = sm ? 300 : 360, l = 46, r = 12, t = 12, b = 44;
    const X = (x.log ? logs : lin)(x.domain[0], x.domain[1], l, W - r), Y = (y.log ? logs : lin)(y.domain[0], y.domain[1], H - b, t);
    if (shade) el("rect", { x: X(shade[0]), y: t, width: X(shade[1]) - X(shade[0]), height: H - b - t, fill: "var(--gold)", opacity: .06 }, svg);
    for (const v of yTicks) { el("line", { x1: l, x2: W - r, y1: Y(v), y2: Y(v), class: "grid" }, svg); el("text", { x: l - 6, y: Y(v) + 4, "text-anchor": "end" }, svg, yl(v)); }
    for (const v of xTicks) { el("line", { x1: X(v), x2: X(v), y1: t, y2: H - b, class: "grid" }, svg); el("text", { x: X(v), y: H - b + 16, "text-anchor": "middle" }, svg, xl(v)); }
    el("text", { x: (l + W - r) / 2, y: H - 6, "text-anchor": "middle" }, svg, xTitle);
    el("text", { x: l, y: t - 2 + 0, "text-anchor": "start", dy: -4 }, svg, yTitle);
    for (const p of [...pts].sort((a, b) => (a.a ? 1 : 0) - (b.a ? 1 : 0))) {
      const c = el("circle", { cx: X(x.v(p)), cy: Y(y.v(p)), r: p.a ? 4 : 3, class: "dot" + (p.a ? " a" : ""), "fill-opacity": p.a ? .85 : .4 }, svg);
      hover(c, F, () => tip(p), onPick && (() => onPick(p)));
    }
    for (const lb of labels) {
      const p = pts.find(q => q.r === lb.r); if (!p) continue;
      const anchor = X(x.v(p)) > W * .6 ? "end" : "start";
      el("text", { x: X(x.v(p)) + (anchor === "end" ? -8 : 8), y: Y(y.v(p)) + (lb.dy ?? 4), "text-anchor": anchor, class: "lab" }, svg, lb.text || p.r.split("/")[1]);
    }
    return H;
  });
}

// Dumbbells: a gray start dot joined to an accent end dot. Rows: {label, x0, x1, a, tip}.
export function dumbbell(fig, rows, { domain, ticks, tickFmt, onPick } = {}) {
  const f = frame(fig, (svg, W, sm, F) => {
    const lw = sm ? 0 : 150, rh = sm ? 40 : 28, t = 6, b = 24, r = 14;
    const H = t + rows.length * rh + b, X = lin(domain[0], domain[1], lw + 6, W - r);
    for (const v of ticks) { el("line", { x1: X(v), x2: X(v), y1: t, y2: H - b, class: "grid" }, svg); el("text", { x: X(v), y: H - b + 16, "text-anchor": "middle" }, svg, tickFmt(v)); }
    rows.forEach((row, i) => {
      const yc = t + i * rh + rh * (sm ? .7 : .5);
      if (sm) el("text", { x: 6, y: t + i * rh + 12, class: "lab" }, svg, row.label);
      else el("text", { x: lw - 6, y: yc + 4, "text-anchor": "end", class: "lab" }, svg, row.label);
      el("line", { x1: X(row.x0), x2: X(row.x1), y1: yc, y2: yc, class: "stem" + (row.a ? " a" : "") }, svg);
      el("circle", { cx: X(row.x0), cy: yc, r: 4, class: "dot" }, svg);
      const end = el("circle", { cx: X(row.x1), cy: yc, r: 5, class: "dot a" }, svg);
      const g = el("rect", { x: X(row.x0) - 6, y: yc - rh / 2, width: X(row.x1) - X(row.x0) + 12, height: rh, class: "hit" }, svg);
      hover(g, F, row.tip, onPick && (() => onPick(row)));
      void end;
    });
    return H;
  });
}

// Heatmap: one row per repo, one cell per week, each row scaled to its own busiest week (one hue, dark to gold).
// Rows: {label, values, a, repo}. `cols` names each column (a week's start date); `ticks` are [index, label] pairs.
export function heatmap(fig, rows, { cols, ticks, tip, onPick } = {}) {
  frame(fig, (svg, W, sm, F) => {
    const lw = sm ? 96 : 170, t = 18, rh = sm ? 16 : 18, gap = 2, r = 4;
    const cw = (W - lw - r) / cols.length, H = t + rows.length * rh + 4;
    for (const [i, label] of ticks) el("text", { x: lw + i * cw, y: t - 6, class: "lab" }, svg, label);
    rows.forEach((row, j) => {
      const y = t + j * rh, max = Math.max(...row.values) || 1;
      let lab = sm && row.label.includes("/") ? row.label.split("/")[1] : row.label;
      const lt = el("text", { x: lw - 8, y: y + rh / 2 + 4, "text-anchor": "end", class: row.a ? "hl" : "lab" }, svg, lab);
      while (lt.getComputedTextLength?.() > lw - 12 && lab.length > 6) { lab = lab.slice(0, -2); lt.textContent = lab + "…"; }
      row.values.forEach((v, i) => {
        const c = el("rect", { x: lw + i * cw, y: y + gap / 2, width: Math.max(cw - gap, 1), height: rh - gap, rx: 2, class: "cell", "fill-opacity": (0.06 + 0.94 * v / max).toFixed(3) }, svg);
        hover(c, F, () => tip(row, i, v), onPick && (() => onPick(row)));
      });
    });
    return H;
  });
}

// Small multiples: one small line chart per panel on a shared y scale, so the panels compare.
// Panels: {title, values, a, repo}. `ticks` are [index, label] pairs under each panel.
export function multiples(fig, panels, { ticks, tip, yFmt = short, onPick } = {}) {
  frame(fig, (svg, W, sm, F) => {
    const per = 2, gx = 18, gy = 26, ph = sm ? 96 : 110, th = 18, b = 16;
    const pw = (W - gx * (per - 1)) / per, top = Math.max(...panels.flatMap(p => p.values)), step = 10 ** Math.floor(Math.log10(top / 2)), max = Math.ceil(top / 2 / step) * step * 2;
    const rows = Math.ceil(panels.length / per), H = rows * (th + ph + b) + (rows - 1) * gy;
    panels.forEach((p, k) => {
      const ox = (k % per) * (pw + gx), oy = Math.floor(k / per) * (th + ph + b + gy);
      const X = lin(0, p.values.length - 1, ox, ox + pw), Y = lin(0, max, oy + th + ph, oy + th);
      el("text", { x: ox, y: oy + 12, class: p.a ? "hl" : "lab" }, svg, p.title);
      el("line", { x1: ox, x2: ox + pw, y1: Y(0), y2: Y(0), class: "grid" }, svg);
      el("line", { x1: ox, x2: ox + pw, y1: Y(max / 2), y2: Y(max / 2), class: "grid" }, svg);
      if (k % per === 0) el("text", { x: ox + 2, y: Y(max / 2) - 4 }, svg, yFmt(max / 2) + "/wk");
      for (const [i, label] of ticks) el("text", { x: X(i), y: oy + th + ph + 14, "text-anchor": "middle" }, svg, label);
      const d = p.values.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join("");
      el("path", { class: "area" + (p.a ? "" : " g"), d: d + `L${X(p.values.length - 1)},${Y(0)}L${X(0)},${Y(0)}Z` }, svg);
      el("path", { class: "ln" + (p.a ? "" : " g"), d }, svg);
      const hit = el("rect", { x: ox, y: oy + th, width: pw, height: ph, class: "hit" }, svg);
      const dot = el("circle", { r: 3.5, class: "dot" + (p.a ? " a" : ""), visibility: "hidden" }, svg);
      const move = e => {
        const rect = svg.getBoundingClientRect(), mx = (e.clientX - rect.left) * W / rect.width;
        const i = Math.max(0, Math.min(p.values.length - 1, Math.round((mx - ox) / (pw / (p.values.length - 1)))));
        dot.setAttribute("cx", X(i)); dot.setAttribute("cy", Y(p.values[i])); dot.setAttribute("visibility", "visible");
        F.show(X(i) * rect.width / W, Y(p.values[i]) * rect.height / H, tip(p, i));
      };
      hit.addEventListener("pointermove", move);
      hit.addEventListener("pointerdown", move);
      hit.addEventListener("pointerleave", () => { F.hide(); dot.setAttribute("visibility", "hidden"); });
      if (onPick) hit.addEventListener("click", () => onPick(p));
    });
    return H;
  });
}

// Tabs above a chart.
export function tabs(fig, names, onPick, start = names[0]) {
  const box = fig.querySelector(".tabs");
  const set = k => { box.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.textContent === k)); onPick(k); };
  for (const k of names) { const b = document.createElement("button"); b.type = "button"; b.textContent = k; b.onclick = () => set(k); box.appendChild(b); }
  set(start);
}
