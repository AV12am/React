// A foresight study's charts (public/data/foresight.json → study.charts), drawn on its own page (src/site/foresight.js).
// Two forms, each interactive and each with its numbers as a table underneath:
//   line — values over the years, one line per series (≤ 4); a crosshair and a note follow the pointer;
//          `from` marks where the record ends and the projection begins (dashed after it, the field shaded).
//          { type: 'line', title, unit, x: [2020, …], series: [{ name, values: [n|null, …] }], from?, note?, source? }
//   bars — one value per item, largest-to-smallest as written; pointing at a bar shows its note.
//          { type: 'bars', title, unit, items: [{ label, value, note? }], note?, source? }
//   bands — a range (and a point, where there is one) per item on one scale: the ICD 203 probability words, the
//          sensitivity of a weight; pointing at (or tapping) a row opens its note.
//          { type: 'bands', title, unit, scale: [0, 100], items: [{ label, lo, hi, point?, tag?, note? }], note?, source? }
//   update — the study's update rule to try: mark which signposts came true by their date and the scenario weights
//          are worked out again from the probability chain, as the study will do at its checkpoints.
//          { type: 'update', title, params: { A, B1, B2 }, scenarios: [{ name, w: ['A', 'B1'] | ['-A', '-B2'] … }],
//            groups: [{ by, label }], signposts: [{ id, text, moves: ['A'] | ['B1', 'B2'] | ['B?'] | [], dir: 1|-1, k, by, effect }] }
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

const UK = (loc) => loc === 'uk-UA';
const pct = (p, loc) => `${(p * 100).toLocaleString(loc, { maximumFractionDigits: 0 })}%`;
const num2 = (p, loc) => p.toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The update rule (Bayesian, on odds): a signpost seen by its date multiplies the odds of the parameters it moves by
 * its strength (divides, if it counts against); one not seen by its date moves them 1.5× the other way. `B?` is the
 * branch the capability parameter points to (B1 if A ≥ 0.5, else B2). Returns the parameters and the weights (pure — tested). */
export function updateChain(params, signposts, states = {}, scenarios = []) {
  const odds = (p) => p / (1 - p); const prob = (o) => o / (1 + o);
  const step = (name, base, pick = (m) => m === name) => {
    let o = odds(base);
    for (const sp of signposts) {
      const st = states[sp.id] || 0; if (!st || !(sp.moves || []).some(pick)) continue;
      o *= st > 0 ? sp.k ** sp.dir : 1.5 ** -sp.dir;
    }
    return prob(o);
  };
  const A = step('A', params.A);
  const branch = A >= 0.5 ? 'B1' : 'B2';
  const B1 = step('B1', params.B1, (m) => m === 'B1' || (m === 'B?' && branch === 'B1'));
  const B2 = step('B2', params.B2, (m) => m === 'B2' || (m === 'B?' && branch === 'B2'));
  const P = { A, B1, B2 };
  const term = (t) => (t.startsWith('-') ? 1 - P[t.slice(1)] : P[t]);
  return { A, B1, B2, weights: scenarios.map((sc) => sc.w.reduce((a, t) => a * term(t), 1)) };
}

function bandsHtml(c, id, loc) {
  const [s0, s1] = c.scale || [0, 100]; const at = (v) => `${(((v - s0) / (s1 - s0)) * 100).toFixed(2)}%`;
  const step = (s1 - s0) % 5 === 0 && s1 - s0 <= 50 ? (s1 - s0) / 5 : (s1 - s0) / 4;
  const ticks = []; for (let v = s0; v <= s1 + 1e-9; v += step) ticks.push(v);
  // long labels stand above their bar unless the chart has the whole row
  const stack = !c.wide && (c.items || []).some((it) => String(it.label).length > 28);
  const rows = (c.items || []).map((it, i) => `<div class="fb-r" tabindex="0" data-i="${i}"><span class="fb-l">${esc(it.label)}</span>
<span class="fb-t"><i class="fb-band" style="left:${at(it.lo)};width:calc(${at(it.hi)} - ${at(it.lo)})"></i>${it.point != null ? `<b class="fb-pt" style="left:${at(it.point)}"></b>` : ''}</span>
<span class="fb-v">${esc(it.tag || (it.point != null ? fmt(it.point, loc, c.unit) : `${fmt(it.lo, loc)}–${fmt(it.hi, loc, c.unit)}`))}</span>${it.note ? `<span class="fb-n">${esc(it.note)}</span>` : ''}</div>`).join('');
  return `<figure class="fc fc-bands${c.wide ? ' fc--wide' : ''}${stack ? ' fb--stack' : ''}" id="${esc(id)}" data-type="bands" style="--fb-step:${((step / (s1 - s0)) * 100).toFixed(4)}%">
<figcaption><b>${esc(c.title)}</b>${c.unit ? `<span>${esc(c.unit)}</span>` : ''}</figcaption>
<div class="fb"><div class="fb-sc" aria-hidden="true"><span></span><span class="fb-ticks">${ticks.map((v) => `<i style="left:${at(v)}">${(+v.toFixed(1)).toLocaleString(loc)}</i>`).join('')}</span></div>${rows}</div>
${c.note ? `<p class="fc-note">${esc(c.note)}</p>` : ''}${c.source ? `<p class="fc-src">${esc(c.source)}</p>` : ''}
</figure>`;
}

function updateHtml(c, id, loc) {
  const uk = UK(loc);
  const seg = (sp) => (sp.moves || []).length
    ? `<div class="fu-seg" role="group" aria-label="${esc(sp.id)}">${[[0, uk ? 'невідомо' : 'unknown'], [1, uk ? 'сталося' : 'happened'], [-1, uk ? 'не сталося' : 'did not']].map(([v, t]) => `<button type="button" data-id="${esc(sp.id)}" data-v="${v}" aria-pressed="${v === 0}">${t}</button>`).join('')}</div>`
    : `<span class="fu-na">${uk ? 'лише ризик' : 'risk only'}</span>`;
  const groups = (c.groups || []).map((g) => `<div class="fu-g"><span class="fs-sk">${esc(g.label)}</span>${(c.signposts || []).filter((sp) => sp.by === g.by).map((sp) => `<div class="fu-s"><span class="fu-id">${esc(sp.id)}</span><p>${esc(sp.text)}<em class="fu-e">${esc(sp.effect || '')}</em></p>${seg(sp)}</div>`).join('')}</div>`).join('');
  const rows = (c.scenarios || []).map((sc, i) => `<div class="fu-r" data-i="${i}"><span class="fu-n">${esc(sc.name)}</span><span class="fu-bar"><i></i><s></s></span><b class="fu-p"></b><em class="fu-d"></em></div>`).join('');
  return `<figure class="fc fc--wide fu" id="${esc(id)}" data-type="update">
<figcaption><b>${esc(c.title)}</b><button type="button" class="fu-reset">${uk ? 'Скинути' : 'Reset'}</button></figcaption>
${c.lead ? `<p class="fc-note">${esc(c.lead)}</p>` : ''}
<div class="fu-w"><div class="fu-left"><div class="fu-rows">${rows}</div><p class="fu-par" aria-live="polite"></p><p class="fc-src">${uk ? 'Риска — вага грудня 2026 року.' : 'Tick: the December 2026 weight.'}</p></div>
<div class="fu-sps">${groups}</div></div>
${c.note ? `<p class="fc-note">${esc(c.note)}</p>` : ''}${c.source ? `<p class="fc-src">${esc(c.source)}</p>` : ''}
</figure>`;
}

function wireBands(fig) {
  fig.querySelectorAll('.fb-r').forEach((r) => r.addEventListener('click', () => {
    const on = !r.classList.contains('on'); fig.querySelectorAll('.fb-r.on').forEach((x) => x.classList.remove('on')); r.classList.toggle('on', on);
  }));
}

function wireUpdate(fig, c, loc) {
  const states = {};
  const base = updateChain(c.params, c.signposts || [], {}, c.scenarios || []);
  const max = Math.max(0.6, ...base.weights);
  const rows = [...fig.querySelectorAll('.fu-r')];
  const draw = () => {
    const now = updateChain(c.params, c.signposts || [], states, c.scenarios || []);
    rows.forEach((r, i) => {
      const w = now.weights[i]; const b = base.weights[i]; const d = Math.round(w * 100) - Math.round(b * 100);
      r.querySelector('.fu-bar i').style.width = `${(w / max) * 100}%`;
      r.querySelector('.fu-bar s').style.left = `${(b / max) * 100}%`;
      r.querySelector('.fu-p').textContent = pct(w, loc);
      const dd = r.querySelector('.fu-d'); dd.textContent = d ? `${d > 0 ? '+' : '−'}${Math.abs(d)} ${UK(loc) ? 'п.п.' : 'pp'}` : '';
    });
    const chg = (k) => `${k} ${num2(base[k], loc)}${Math.abs(now[k] - base[k]) > 0.0049 ? ` → ${num2(now[k], loc)}` : ''}`;
    fig.querySelector('.fu-par').textContent = ['A', 'B1', 'B2'].map(chg).join(' · ');
  };
  fig.addEventListener('click', (e) => {
    const b = e.target.closest('.fu-seg button');
    if (b) {
      states[b.dataset.id] = +b.dataset.v;
      b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      draw(); return;
    }
    if (e.target.closest('.fu-reset')) {
      for (const k of Object.keys(states)) delete states[k];
      fig.querySelectorAll('.fu-seg button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === '0')));
      draw();
    }
  });
  draw();
}

/** The chart's frame: title, legend, the drawing's place, the note and source, the numbers as a table. */
export function chartHtml(c, id, loc = 'en-GB') {
  if (c.type === 'bands') return bandsHtml(c, id, loc);
  if (c.type === 'update') return updateHtml(c, id, loc);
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
  figs.forEach((fig, i) => { if (charts[i]?.type === 'bands') wireBands(fig); else if (charts[i]?.type === 'update') wireUpdate(fig, charts[i], loc); });
  const draw = () => figs.forEach((fig, i) => {
    const c = charts[i]; const plot = fig.querySelector('.fc-plot'); if (!plot) return; const tip = plot.querySelector('.fc-tip');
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
