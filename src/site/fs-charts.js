// A foresight study's charts (public/data/foresight.json → study.charts), drawn on its own page (src/site/foresight.js).
// Two forms, each interactive and each with its numbers as a table underneath:
//   line — values over the years, one line per series (≤ 4); a crosshair and a note follow the pointer;
//          `from` marks where the record ends and the projection begins (dashed after it, the field shaded).
//          { type: 'line', title, unit, x: [2020, …], series: [{ name, values: [n|null, …] }], from?, note?, source? }
//   bars — one value per item, largest-to-smallest as written; pointing at a bar shows its note.
//          { type: 'bars', title, unit, items: [{ label, value, note? }], note?, source? }
// Colours: four hues in a fixed order, checked for colour-blind separation and contrast on the dark page.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const HUES = ['#5b9bd5', '#c05a69', '#b8963f', '#8a8ad6'];
const NS = 'http://www.w3.org/2000/svg';

/** A clean upper bound and step for an axis that starts at `lo` (pure — tested). */
export function niceScale(lo, hi, ticks = 4) {
  if (!(hi > lo)) hi = lo + 1;
  const raw = (hi - lo) / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  return { lo: Math.floor(lo / step) * step, hi: Math.ceil(hi / step) * step, step };
}
const fmt = (v, loc, unit = '') => (v == null || Number.isNaN(v) ? '—' : `${(+v).toLocaleString(loc, { maximumFractionDigits: Math.abs(v) < 10 ? 2 : 1 })}${unit ? (/^[%‰]/.test(unit) ? unit : ` ${unit}`) : ''}`);

/** The chart's frame: title, legend, the drawing's place, the note and source, the numbers as a table. */
export function chartHtml(c, id, loc = 'en-GB') {
  const series = c.type === 'line' ? (c.series || []).slice(0, 4) : [];
  const legend = series.length > 1 ? `<ul class="fc-leg">${series.map((s, i) => `<li><i style="background:${HUES[i]}"></i>${esc(s.name)}</li>`).join('')}</ul>` : '';
  let table = '';
  if (c.type === 'line') {
    table = `<table><thead><tr><th></th>${series.map((s) => `<th>${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${(c.x || []).map((x, k) => `<tr><th>${esc(x)}</th>${series.map((s) => `<td>${fmt(s.values?.[k], loc)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  } else if (c.type === 'bars') {
    table = `<table><tbody>${(c.items || []).map((it) => `<tr><th>${esc(it.label)}</th><td>${fmt(it.value, loc)}</td></tr>`).join('')}</tbody></table>`;
  }
  return `<figure class="fc" id="${esc(id)}" data-type="${esc(c.type)}">
<figcaption><b>${esc(c.title)}</b>${c.unit ? `<span>${esc(c.unit)}</span>` : ''}</figcaption>${legend}
<div class="fc-plot"><div class="fc-tip" hidden></div></div>
${c.note ? `<p class="fc-note">${esc(c.note)}</p>` : ''}${c.source ? `<p class="fc-src">${esc(c.source)}</p>` : ''}
${table ? `<details class="fc-tab"><summary>${loc === 'uk-UA' ? 'Таблиця' : 'Table'}</summary>${table}</details>` : ''}
</figure>`;
}

const el = (name, attrs = {}, parent) => { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); parent?.appendChild(e); return e; };
const text = (parent, x, y, s, attrs = {}) => { const t = el('text', { x, y, ...attrs }, parent); t.textContent = s; return t; };

function line(plot, c, loc) {
  const W = plot.clientWidth; const H = Math.round(Math.min(360, Math.max(220, W * 0.42)));
  const series = (c.series || []).slice(0, 4); const xs = c.x || [];
  const all = series.flatMap((s) => (s.values || []).filter((v) => v != null));
  if (!xs.length || !all.length) return null;
  const sc = niceScale(Math.min(0, ...all), Math.max(...all));
  const padL = 44; const padR = 16; const top = 12; const bot = H - 28;
  const x = (k) => padL + (xs.length === 1 ? 0.5 : k / (xs.length - 1)) * (W - padL - padR);
  const y = (v) => bot - ((v - sc.lo) / (sc.hi - sc.lo)) * (bot - top);
  const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': c.title || '' });
  const from = c.from != null ? xs.indexOf(c.from) : -1;
  if (from >= 0 && from < xs.length - 1) {
    el('rect', { class: 'fc-proj', x: x(from), y: top, width: x(xs.length - 1) - x(from), height: bot - top }, svg);
    text(svg, x(from) + 8, top + 14, loc === 'uk-UA' ? 'ПРОЄКЦІЯ' : 'PROJECTION', { class: 'fc-pl' });
  }
  for (let v = sc.lo; v <= sc.hi + 1e-9; v += sc.step) {
    el('line', { class: v === 0 ? 'fc-zero' : 'fc-grid', x1: padL, x2: W - padR, y1: y(v), y2: y(v) }, svg);
    text(svg, padL - 8, y(v) + 4, (+v.toFixed(6)).toLocaleString(loc), { class: 'fc-ax', 'text-anchor': 'end' });
  }
  const every = Math.max(1, Math.ceil(xs.length / Math.max(2, Math.floor((W - padL - padR) / 56))));
  xs.forEach((v, k) => { if ((k % every === 0 && xs.length - 1 - k >= every) || k === xs.length - 1) text(svg, x(k), H - 8, String(v), { class: 'fc-ax', 'text-anchor': 'middle' }); });
  series.forEach((s, i) => {
    const pts = (s.values || []).map((v, k) => (v == null ? null : [x(k), y(v)]));
    const seg = (a, b, dash) => { let d = ''; let pen = false; for (let k = a; k <= b; k++) { const p = pts[k]; if (!p) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`; pen = true; } if (d) el('path', { d, class: `fc-line${dash ? ' fc-dash' : ''}`, stroke: HUES[i] }, svg); };
    if (from >= 0) { seg(0, from, false); seg(from, xs.length - 1, true); } else seg(0, xs.length - 1, false);
  });
  const g = el('g', { class: 'fc-hover', visibility: 'hidden' }, svg);
  const cross = el('line', { class: 'fc-cross', y1: top, y2: bot }, g);
  const dots = series.map((s, i) => el('circle', { r: 4.5, fill: HUES[i], class: 'fc-dot' }, g));
  return {
    svg,
    at(px) { return Math.max(0, Math.min(xs.length - 1, Math.round(((px - padL) / (W - padL - padR)) * (xs.length - 1)))); },
    show(k, tip) {
      g.setAttribute('visibility', 'visible');
      cross.setAttribute('x1', x(k)); cross.setAttribute('x2', x(k));
      series.forEach((s, i) => { const v = s.values?.[k]; dots[i].setAttribute('visibility', v == null ? 'hidden' : 'visible'); if (v != null) { dots[i].setAttribute('cx', x(k)); dots[i].setAttribute('cy', y(v)); } });
      tip.innerHTML = `<b>${esc(xs[k])}${from >= 0 && k > from ? ` · ${loc === 'uk-UA' ? 'проєкція' : 'projection'}` : ''}</b>${series.map((s, i) => `<span><i style="background:${HUES[i]}"></i>${series.length > 1 ? `${esc(s.name)} ` : ''}<em>${fmt(s.values?.[k], loc, c.unit)}</em></span>`).join('')}`;
      return x(k);
    },
    hide() { g.setAttribute('visibility', 'hidden'); },
  };
}

function bars(plot, c, loc) {
  const items = c.items || []; if (!items.length) return null;
  const W = plot.clientWidth; const row = 34; const top = 4; const H = top + items.length * row + 4;
  const labW = Math.min(240, Math.max(120, W * 0.32)); const padR = 64;
  const vals = items.map((it) => +it.value || 0); const sc = niceScale(Math.min(0, ...vals), Math.max(...vals));
  const x = (v) => labW + ((v - sc.lo) / (sc.hi - sc.lo)) * (W - labW - padR);
  const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': c.title || '' });
  const rects = items.map((it, k) => {
    const y0 = top + k * row; const v = +it.value || 0; const a = x(Math.min(0, v)); const b = x(Math.max(0, v));
    const hit = el('rect', { class: 'fc-hit', x: 0, y: y0, width: W, height: row }, svg);
    const t = text(svg, labW - 12, y0 + row / 2 + 4, it.label, { class: 'fc-bl', 'text-anchor': 'end' });
    if (t.getComputedTextLength && t.getComputedTextLength() > labW - 16) { let s = String(it.label); while (s.length > 4 && t.getComputedTextLength() > labW - 16) { s = s.slice(0, -2); t.textContent = `${s}…`; } }
    const r = el('rect', { class: 'fc-bar', x: a, y: y0 + 9, width: Math.max(1, b - a), height: row - 18, rx: 3, fill: HUES[0] }, svg);
    text(svg, b + 8, y0 + row / 2 + 4, fmt(it.value, loc, c.unit), { class: 'fc-bv' });
    return { hit, r, y0 };
  });
  el('line', { class: 'fc-zero', x1: x(0), x2: x(0), y1: top, y2: H - 4 }, svg);
  return {
    svg,
    at(px, py) { return Math.max(0, Math.min(items.length - 1, Math.floor((py - top) / row))); },
    show(k, tip) {
      rects.forEach((q, j) => q.r.classList.toggle('dim', j !== k));
      const it = items[k];
      tip.innerHTML = `<b>${esc(it.label)}</b><span><em>${fmt(it.value, loc, c.unit)}</em></span>${it.note ? `<p>${esc(it.note)}</p>` : ''}`;
      return x(Math.max(0, +it.value || 0));
    },
    hide() { rects.forEach((q) => q.r.classList.remove('dim')); },
    rowY: (k) => top + k * row,
  };
}

/** Draws every chart frame under `root` at its real width, again on resize; the pointer (or a finger) reads it. */
export function renderCharts(root, charts, loc = 'en-GB') {
  const figs = [...root.querySelectorAll('figure.fc')];
  const draw = () => figs.forEach((fig, i) => {
    const c = charts[i]; const plot = fig.querySelector('.fc-plot'); const tip = plot.querySelector('.fc-tip');
    plot.querySelector('svg')?.remove();
    const ch = c?.type === 'line' ? line(plot, c, loc) : c?.type === 'bars' ? bars(plot, c, loc) : null;
    if (!ch) return;
    plot.insertBefore(ch.svg, tip);
    const move = (e) => {
      const r = ch.svg.getBoundingClientRect(); const px = e.clientX - r.left; const py = e.clientY - r.top;
      const k = ch.at(px, py); const ax = ch.show(k, tip);
      tip.hidden = false;
      const tw = tip.offsetWidth; const left = ax + 14 + tw > r.width ? ax - 14 - tw : ax + 14;
      tip.style.left = `${Math.max(0, left)}px`;
      tip.style.top = `${ch.rowY ? ch.rowY(k) + 34 : 8}px`;
    };
    const leave = () => { ch.hide(); tip.hidden = true; };
    ch.svg.addEventListener('pointermove', move);
    ch.svg.addEventListener('pointerdown', move);
    ch.svg.addEventListener('pointerleave', leave);
  });
  draw();
  let w = root.clientWidth; let t = 0;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (root.clientWidth !== w) { w = root.clientWidth; draw(); } }, 150); });
}
