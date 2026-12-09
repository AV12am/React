// The engraved plates (.plate) as drawn by hand: each straight line gets the slight bow of a pen stroke and ends a
// touch short or long, a stroked box is four strokes, a circle is one turn that does not quite close. The irregularity
// is seeded by the plate and the element, so a plate looks the same on every visit — drawn once, not jittering.
// Then each plate is drawn once, stroke by stroke, the first time it comes into view (in a menu: the first time the
// menu opens): the frame and the rules first, then the data, then the marks, the shading and the words. No loops,
// no replays on hover. With reduced motion the plates are shown drawn.
const NS = 'http://www.w3.org/2000/svg';
const STROKED = /\bpl-(r|tick|grid|line|fine|fine-l|s|contour)\b/;

/** A small deterministic random source (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const f = (n) => Math.round(n * 100) / 100;

/** One pen stroke from (x1,y1) to (x2,y2): a faint bow, the ends a little off (pure — tested). */
export function strokeD(x1, y1, x2, y2, r) {
  const dx = x2 - x1; const dy = y2 - y1; const L = Math.hypot(dx, dy) || 1;
  const ux = dx / L; const uy = dy / L; const nx = -uy; const ny = ux;
  const s0 = (r() - 0.35) * Math.min(1, L * 0.04); const s1 = (r() - 0.35) * Math.min(1, L * 0.04); // short or past the end
  const j = () => (r() - 0.5) * 0.35;
  const ax = x1 - ux * s0 + j(); const ay = y1 - uy * s0 + j();
  const bx = x2 + ux * s1 + j(); const by = y2 + uy * s1 + j();
  const bow = (r() - 0.5) * Math.min(L * 0.022, 1.5);
  const t = 0.4 + r() * 0.2; // the pen's weight is not always in the middle
  const cx = ax + (bx - ax) * t + nx * bow * 2; const cy = ay + (by - ay) * t + ny * bow * 2;
  return `M${f(ax)} ${f(ay)}Q${f(cx)} ${f(cy)} ${f(bx)} ${f(by)}`;
}

/** A circle drawn in one turn that overshoots its start a little and does not meet it exactly (pure — tested). */
export function circleD(cx, cy, rad, r) {
  const n = 26; const a0 = r() * Math.PI * 2; const over = 0.18 + r() * 0.16;
  const p1 = r() * 6; const p2 = r() * 6; const drift = (r() - 0.5) * Math.min(0.9, rad * 0.06);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n; const a = a0 + k * (Math.PI * 2 + over);
    const rr = rad * (1 + 0.011 * Math.sin(2 * a + p1) + 0.007 * Math.sin(3 * a + p2)) + drift * k;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  // Catmull-Rom through the points, as cubic Béziers
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]; const pa = pts[i]; const pb = pts[i + 1]; const p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += `C${f(pa[0] + (pb[0] - p0[0]) / 6)} ${f(pa[1] + (pb[1] - p0[1]) / 6)} ${f(pb[0] - (p3[0] - pa[0]) / 6)} ${f(pb[1] - (p3[1] - pa[1]) / 6)} ${f(pb[0])} ${f(pb[1])}`;
  }
  return d;
}

const num = (el, a) => parseFloat(el.getAttribute(a) || '0');
function swap(el, d) {
  const p = document.createElementNS(NS, 'path');
  for (const { name, value } of [...el.attributes]) if (!['x1', 'y1', 'x2', 'y2', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'pathLength'].includes(name)) p.setAttribute(name, value);
  p.setAttribute('d', d);
  el.replaceWith(p);
  return p;
}

/** Redraws a plate's straight lines, stroked boxes and rings as pen strokes. */
export function roughen(svg, key = '') {
  if (svg.dataset.hand) return;
  svg.dataset.hand = '1';
  const els = [...svg.querySelectorAll('line, rect, circle')].filter((el) => !el.closest('defs, pattern, .pm'));
  els.forEach((el, i) => {
    const r = rng(hash(`${key}|${i}|${el.getAttribute('class') || ''}`));
    const cls = el.getAttribute('class') || '';
    if (el.tagName === 'line') {
      if (/\bpl-today\b/.test(cls)) return; // the dashed «today» stays a dashed rule
      swap(el, strokeD(num(el, 'x1'), num(el, 'y1'), num(el, 'x2'), num(el, 'y2'), r));
    } else if (el.tagName === 'rect' && STROKED.test(cls) && !el.getAttribute('fill')) {
      const x = num(el, 'x'); const y = num(el, 'y'); const w = num(el, 'width'); const h = num(el, 'height');
      swap(el, [strokeD(x, y, x + w, y, r), strokeD(x + w, y, x + w, y + h, r), strokeD(x + w, y + h, x, y + h, r), strokeD(x, y + h, x, y, r)].join(''));
    } else if (el.tagName === 'circle' && STROKED.test(cls) && num(el, 'r') > 4) {
      swap(el, circleD(num(el, 'cx'), num(el, 'cy'), num(el, 'r'), r));
    }
  });
}

const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const PEN = /\beg-(ink|ink2|fine|ht|mag)\b/; // the menus' engravings (scripts/menu-plates.mjs); their dashed lines fade in
const isStroke = (el) => el.tagName === 'path' && !el.closest('.pm') && (STROKED.test(el.getAttribute('class') || '') || PEN.test(el.getAttribute('class') || '') || /\bpl-d\b/.test(el.getAttribute('class') || ''));
const rank = (el) => { const c = el.getAttribute('class') || ''; return /\bpl-(grid|fine-l)\b/.test(c) ? 0 : /\bpl-(r|tick|s|fine|line)\b|\beg-ink\b/.test(c) ? 1 : /\beg-ht\b/.test(c) ? 3 : 2; };

/** Hides what is to be drawn: every stroke draws nothing yet, the rest is transparent. */
function prime(svg) {
  const strokes = [...svg.querySelectorAll('path')].filter(isStroke);
  const rest = [...svg.querySelectorAll('text, .pm, .pl-dia, .pl-hit, .pl-pin, .pl-fill, .pl-bar, .pl-stamp, .pl-today, .eg-route, .eg-crease, .eg-pin, [fill^="url("]')].filter((el) => !el.closest('defs, pattern') && !strokes.includes(el));
  for (const p of strokes) p.style.strokeDasharray = '0 99999';
  for (const el of rest) el.style.opacity = '0';
  return { strokes: strokes.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map((x) => x.p), rest };
}

const done = (el, props) => () => { props.forEach((k) => { el.style[k] = ''; }); el.getAnimations().forEach((x) => x.cancel()); };

/** Draws a primed plate (now on screen): strokes one after another with the pen's overlap, then the marks and words. */
function draw(svg, parts) {
  const scale = svg.getScreenCTM()?.a || 1;
  let at = 0; let prevShort = false; const plan = [];
  for (const p of parts.strokes) {
    const L = Math.max(1, p.getTotalLength() * scale) + 2;
    const short = L < 14;
    const dur = short ? 90 : Math.min(700, 160 + L * 1.6);
    if (plan.length) at += short && prevShort ? 14 : Math.min(220, plan[plan.length - 1].dur * 0.5);
    plan.push({ p, at, dur, L }); prevShort = short;
  }
  const total = plan.length ? plan[plan.length - 1].at + plan[plan.length - 1].dur : 0;
  const k = total > 2200 ? 2200 / total : 1; // a plate takes at most a couple of seconds
  for (const { p, at: t0, dur, L } of plan) {
    p.style.strokeDasharray = `${L} ${L}`; p.style.strokeDashoffset = String(L);
    p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: dur * Math.max(k, 0.5), delay: t0 * k, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' })
      .finished.then(done(p, ['strokeDasharray', 'strokeDashoffset'])).catch(() => {});
  }
  const start = total * k * 0.55;
  parts.rest.forEach((el, i) => {
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: start + i * 22, easing: 'ease-out', fill: 'forwards' })
      .finished.then(done(el, ['opacity'])).catch(() => {});
  });
}

/** Every plate on the page: by hand; drawn once when first seen (or when its menu first opens). */
export function startHand(root = document) {
  const plates = [...root.querySelectorAll('svg.plate')];
  plates.forEach((svg, i) => roughen(svg, `${location.pathname}|${svg.closest('[id]')?.id || ''}|${i}`));
  if (still() || typeof IntersectionObserver !== 'function' || !Element.prototype.animate) return;
  const parts = new Map(plates.map((svg) => [svg, prime(svg)]));
  const once = (svg) => {
    if (svg.dataset.drawn) return; svg.dataset.drawn = '1';
    requestAnimationFrame(() => draw(svg, parts.get(svg)));
  };
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); once(e.target); } }), { threshold: 0.35 });
  for (const svg of plates) {
    const menu = svg.closest('.ni');
    if (menu) {
      const go = () => { menu.removeEventListener('mouseenter', go); menu.removeEventListener('focusin', go); setTimeout(() => once(svg), 60); };
      menu.addEventListener('mouseenter', go); menu.addEventListener('focusin', go);
    } else io.observe(svg);
  }
}
