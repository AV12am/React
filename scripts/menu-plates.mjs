// The three engravings of the header's menus (src/site/partials/header.html), drawn as pen-and-ink plates:
// Services — a lens over a page, one found word underlined; Products — the CONTEXT broadsheet with a folded map
// across it; Company — a letter closed with a wax seal bearing the mark. Few lines, each one placed: the strokes
// carry the faint unevenness of a pen (src/site/hand.js) and are seeded, so the plates are the same on every build.
// Run: node scripts/menu-plates.mjs   → prints {services, products, company} as SVG strings (JSON)
import { rng, strokeD, circleD } from '../src/site/hand.js';

const PETAL = 'M0 -96L13.44 -57.6L2.4 -23.04L0 -26.88L-2.4 -23.04L-13.44 -57.6Z';

function plate(key) {
  let seed = 1; let clip = 0;
  const next = () => rng((seed++ * 7919) ^ key.length * 104729);
  const S = (x1, y1, x2, y2, cls = 'eg-ink') => `<path class="${cls}" d="${strokeD(x1, y1, x2, y2, next())}"/>`;
  const P = (pts, cls = 'eg-ink', close = true) => pts.slice(0, close ? pts.length : -1).map((a, i) => { const b = pts[(i + 1) % pts.length]; return S(a[0], a[1], b[0], b[1], cls); }).join('');
  const O = (cx, cy, r, cls = 'eg-ink') => `<path class="${cls}" d="${circleD(cx, cy, r, next())}"/>`;
  const D = (d, cls = 'eg-ink') => `<path class="${cls}" d="${d}"/>`;
  // shading: parallel strokes inside a shape, as an engraver lays them
  const hatch = (shape, box, gap, ang, cls = 'eg-ht') => {
    const id = `${key}-c${clip++}`; const [x0, y0, x1, y1] = box; const r = next();
    const L = Math.hypot(x1 - x0, y1 - y0); const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2; const ca = Math.cos(ang); const sa = Math.sin(ang);
    let out = '';
    for (let d = -L / 2; d < L / 2; d += gap * (0.85 + r() * 0.3)) { const px = cx - sa * d; const py = cy + ca * d; out += S(px - ca * L / 2, py - sa * L / 2, px + ca * L / 2, py + sa * L / 2, cls); }
    return `<clipPath id="${id}">${shape}</clipPath><g clip-path="url(#${id})">${out}</g>`;
  };
  const mark = (x, y, s) => `<g class="pm" transform="translate(${x} ${y}) scale(${s})">${Array.from({ length: 8 }, (_, i) => `<path d="${PETAL}" transform="rotate(${i * 45})"/>`).join('')}<path d="M0 -8.64L8.64 0L0 8.64L-8.64 0Z"/></g>`;
  return { S, P, O, D, hatch, mark };
}

const wrap = (inner) => `<svg data-no-i18n class="plate plate--eg" viewBox="0 0 220 132" aria-hidden="true">${inner}</svg>`;

function services() {
  const { S, P, O, D, hatch } = plate('svc');
  let g = '<g transform="rotate(-5 92 70)">';
  // the page, its top right corner folded over
  g += P([[34, 14], [138, 14], [150, 26], [150, 126], [34, 126]]);
  g += hatch('<path d="M138 14 L150 26 L138 26Z"/>', [136, 12, 152, 28], 1.6, 0.785) + P([[138, 14], [138, 26], [150, 26]], 'eg-ink', false);
  // a title and the text, paragraphs of uneven lines
  g += S(46, 28, 96, 28, 'eg-ink2');
  [[38, 112], [45, 120], [52, 104], [59, 82], [70, 116], [77, 108], [84, 120], [91, 74], [102, 112], [109, 118], [116, 96]].forEach(([y, x2]) => { g += S(46, y, x2, y, 'eg-fine'); });
  g += '</g>';
  // the lens: the page shows through it larger — three lines and the one word that was looked for, underlined
  g += '<circle cx="122" cy="68" r="27" class="eg-glass"/>';
  g += S(102, 58, 142, 57, 'eg-mag') + S(100, 70, 128, 69, 'eg-mag') + S(100, 82, 136, 81, 'eg-mag');
  g += S(130, 70, 146, 69, 'eg-ink2') + D('M129 75 Q138 77 147 74', 'eg-ink');
  g += O(122, 68, 27) + O(122, 68, 30.5);
  g += D('M104 56 Q108 48 116 45', 'eg-fine'); // the light on the glass
  // the ferrule and the handle, shaded on its lower side
  g += P([[142, 89], [147, 84], [153, 90], [148, 95]]);
  g += '<path d="M150 92 L182 124 L176 130 L144 98Z" class="eg-sheet"/><path d="M142 89 L147 84 L153 90 L148 95Z" class="eg-sheet"/>';
  g += hatch('<path d="M150 92 L182 124 L176 130 L144 98Z"/>', [140, 88, 186, 132], 2.2, 0.785 + 1.571) + P([[150, 92], [182, 124], [176, 130], [144, 98]]);
  g += S(178, 122, 174, 126, 'eg-fine');
  // the lens's shadow on the page
  g += hatch('<path d="M98 94 Q122 104 148 92 Q124 110 98 94Z"/>', [96, 88, 150, 108], 1.5, 0.2);
  return wrap(g);
}

function products() {
  const { S, P, D, hatch } = plate('prd');
  let g = '<g transform="rotate(-3 78 72)">';
  // the broadsheet: masthead, a double rule, the date line, a lead picture, a headline, three columns
  g += P([[22, 12], [128, 12], [128, 128], [22, 128]]);
  g += '<text x="75" y="27" class="eg-mast" text-anchor="middle">CONTEXT</text>';
  g += S(30, 32, 120, 32, 'eg-ink') + S(30, 34.5, 120, 34.5, 'eg-fine');
  g += '<text x="30" y="40.5" class="eg-lab">DAILY ISSUE</text><text x="120" y="40.5" class="eg-lab" text-anchor="end">NO. 241</text>';
  g += hatch('<path d="M30 46 L82 46 L82 76 L30 76Z"/>', [28, 44, 84, 78], 2.2, 0.62) + P([[30, 46], [82, 46], [82, 76], [30, 76]], 'eg-fine');
  g += S(88, 48, 120, 48, 'eg-ink2') + S(88, 53, 112, 53, 'eg-ink2');
  [60, 65, 70, 75].forEach((y) => { g += S(88, y, 120 - (y % 3) * 3, y, 'eg-fine'); });
  [[30, 52], [60, 88], [92, 120]].forEach(([a, b]) => { for (let y = 84; y <= 120; y += 5) g += S(a, y, b - ((y * 7 + a) % 9), y, 'eg-fine'); });
  g += S(56, 82, 56, 122, 'eg-fine') + S(90, 82, 90, 122, 'eg-fine');
  g += '</g>';
  // the map laid across it, folded in four: creases, three contours, a route between two pins
  g += '<g transform="rotate(7 160 78)">';
  g += hatch('<path d="M114 36 L120 36 L120 126 L114 126Z"/>', [112, 34, 122, 128], 1.5, 1.2); // its shadow on the paper
  g += '<path d="M120 30 L204 30 L204 122 L120 122Z" class="eg-sheet"/>' + P([[120, 30], [204, 30], [204, 122], [120, 122]]);
  g += S(162, 31, 162, 121, 'eg-crease') + S(121, 76, 203, 76, 'eg-crease');
  g += D('M134 96 C130 80 146 66 160 70 C176 74 182 92 170 102 C158 112 138 110 134 96Z', 'eg-fine');
  g += D('M142 94 C140 84 150 78 159 80 C169 83 172 93 165 99 C157 105 144 103 142 94Z', 'eg-fine');
  g += D('M150 91 C150 87 155 85 158 87 C162 89 161 94 157 95 C153 96 150 94 150 91Z', 'eg-fine');
  g += D('M176 44 C186 40 196 48 192 56 C188 63 176 60 174 53 C173 48 174 45 176 44Z', 'eg-fine');
  g += D('M156 90 C164 76 172 64 184 52', 'eg-route');
  g += '<path d="M153 87h6v6h-6z" class="eg-pin"/><path d="M181 49h6v6h-6z" class="eg-pin"/>';
  g += '</g>';
  return wrap(g);
}

function company() {
  const { S, P, D, hatch, mark } = plate('co');
  let g = '';
  // the back of an envelope: the flap and the side folds meeting under the seal
  g += hatch('<path d="M30 120 L196 120 L198 124 L32 124Z"/>', [28, 118, 200, 126], 1.4, 0.1); // its shadow
  g += P([[26, 22], [194, 22], [194, 118], [26, 118]]);
  g += S(26, 22, 110, 76, 'eg-ink2') + S(194, 22, 110, 76, 'eg-ink2');
  g += S(26, 118, 98, 80, 'eg-fine') + S(194, 118, 122, 80, 'eg-fine');
  // the wax: an uneven pool with two runs, shaded on the side away from the light, the mark pressed in
  const r = rng(8121); let blob = '';
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2; let rr = 23 + (r() - 0.5) * 2.6;
    if (i === 6) rr += 6; if (i === 9) rr += 4; // the runs, down and to the right
    blob += `${i ? 'L' : 'M'}${(110 + Math.cos(a) * rr).toFixed(1)} ${(78 + Math.sin(a) * rr).toFixed(1)}`;
  }
  blob += 'Z';
  g += `<path d="${blob}" class="eg-wax"/>`;
  g += hatch(`<path d="${blob}"/>`, [84, 52, 140, 110], 1.5, -0.7);
  g += '<circle cx="110" cy="78" r="15.5" class="eg-wax"/>';
  g += D(blob, 'eg-ink') + D('M110 62.5 A15.5 15.5 0 1 1 109.9 62.5', 'eg-ink2');
  g += hatch('<path d="M110 62.5 A15.5 15.5 0 0 0 110 93.5 A12 12 0 0 1 110 62.5Z"/>', [94, 60, 112, 96], 1.2, 0.6);
  g += mark(110, 78, 0.118);
  g += D('M121 98 Q124 104 121 109', 'eg-fine');
  return wrap(g);
}


// Foresight's plate on the home page — the fan of futures: from NOW the cone of what is possible opens to the
// horizon; four scenarios run out to their ends A–D, a signpost where each crosses the 1-, 3- and 10-year gates.
// Drawn slowly (data-pace="slow"): the cone and the gates, then each future in turn, then the signposts.
function fan() {
  const { S, D, O, hatch } = plate('fan');
  const X0 = 30; const Y0 = 78; const XE = 212; const AX = 150;
  const top = (x) => Y0 - (x - X0) * 0.36; const bot = (x) => Y0 + (x - X0) * 0.36;
  let g = '';
  // the cone, lightly shaded, its two edges as long pen strokes
  g += hatch(`<path d="M${X0} ${Y0} L${XE} ${top(XE)} L${XE} ${bot(XE)}Z"/>`, [X0, top(XE), XE, bot(XE)], 3.4, -0.62);
  g += S(X0, Y0, XE, top(XE), 'eg-fine') + S(X0, Y0, XE, bot(XE), 'eg-fine');
  // the horizon: the axis, the gates, their names
  g += S(X0 - 6, AX, XE + 4, AX, 'eg-ink');
  [[90, '1 YR'], [150, '3 YR'], [206, '10 YR']].forEach(([x, t]) => {
    g += S(x, top(x) - 4, x, bot(x) + 4, 'eg-fine') + S(x, AX - 3, x, AX + 3, 'eg-ink');
    g += `<text x="${x}" y="${AX + 13}" class="eg-axl" text-anchor="middle">${t}</text>`;
  });
  // the four futures, each a single unhurried curve from now to its end
  const ends = [[24, 'A'], [56, 'B'], [98, 'C'], [128, 'D']];
  const yAt = (ye, x) => { // the curve's height at x (the same cubic as drawn)
    let lo = 0; let hi = 1; const bx = (t) => (1 - t) ** 3 * X0 + 3 * (1 - t) ** 2 * t * 76 + 3 * (1 - t) * t * t * 146 + t ** 3 * 206;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (bx(m) < x) lo = m; else hi = m; }
    const t = lo; return (1 - t) ** 3 * Y0 + 3 * (1 - t) ** 2 * t * Y0 + 3 * (1 - t) * t * t * ye + t ** 3 * ye;
  };
  ends.forEach(([ye, l]) => {
    g += D(`M${X0} ${Y0} C76 ${Y0} 146 ${ye} 206 ${ye}`, 'eg-path');
    g += O(206, ye, 3.2, 'eg-ink eg-end');
    g += `<text x="${XE + 2}" y="${ye + 3}" class="eg-axl eg-let">${l}</text>`;
  });
  // the signposts, where each future crosses a gate
  ends.forEach(([ye]) => [90, 150].forEach((x) => { const y = yAt(ye, x); g += `<path class="eg-dia" d="M${x} ${(y - 2.6).toFixed(1)}l2.6 2.6l-2.6 2.6l-2.6 -2.6Z"/>`; }));
  // now
  g += O(X0, Y0, 4.6, 'eg-ink') + `<circle class="eg-dot" cx="${X0}" cy="${Y0}" r="1.7"/>`;
  g += `<text x="${X0}" y="${Y0 + 15}" class="eg-axl" text-anchor="middle">NOW</text>`;
  return `<svg data-no-i18n data-pace="slow" class="plate plate--eg plate--card" viewBox="0 0 230 166" aria-hidden="true">${g}</svg>`;
}

// SCREENPLAY's plate on /products — the scenario space seen at an angle: today at the centre, rings of time around
// it, the sectors of the world as rays, states as points (the likelier, the larger), one path picked out.
function space() {
  const { S, D, O, hatch } = plate('space');
  const cx = 120; const cy = 86; const k = 0.42; // the ellipses' flattening: the space seen from above at an angle
  let g = '';
  const ell = (r, cls) => { let d = ''; const n = 40; const r0 = rng(r * 13);
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2 + 0.2; const rr = r * (1 + (r0() - 0.5) * 0.012); d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr * k).toFixed(1)}`; }
    return D(d, cls); };
  g += hatch(`<ellipse cx="${cx}" cy="${cy}" rx="104" ry="${104 * k}"/>`, [16, cy - 46, 224, cy + 46], 3.6, -0.3);
  [104, 76, 50, 26].forEach((r, i) => { g += ell(r, i ? 'eg-fine' : 'eg-ink'); });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; g += S(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8 * k, cx + Math.cos(a) * 110, cy + Math.sin(a) * 110 * k, 'eg-fine'); }
  // the states: on the rings, along the sectors; a few stand above the plane on stems (the rarer, the higher)
  const pts = [[0.5, 26, 0, 2.6], [1.3, 50, 0, 2.2], [2.4, 50, 10, 1.6], [3.3, 76, 0, 2.4], [4.1, 76, 16, 1.4], [5.2, 50, 0, 1.8], [5.9, 104, 0, 2], [0.9, 104, 22, 1.3], [2.0, 104, 0, 1.7], [4.6, 104, 0, 2.2], [3.7, 26, 0, 1.6]];
  const at = ([a, r, h]) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r * k - h];
  pts.forEach((p) => { const [x, y] = at(p); if (p[2]) g += S(x, y + p[2], x, y + 2, 'eg-fine'); g += `<circle class="eg-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${p[3]}"/>`; });
  // the path picked out: today → a state → its consequence → the next
  const path = [[cx, cy], at(pts[0]), at(pts[1]), at(pts[7])];
  g += D(`M${path.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join(' L')}`, 'eg-route');
  g += O(at(pts[7])[0], at(pts[7])[1], 4.4, 'eg-ink eg-end');
  g += O(cx, cy, 5.5, 'eg-ink') + `<circle class="eg-dot" cx="${cx}" cy="${cy}" r="2"/>`;
  g += `<text x="${cx}" y="${cy + 15}" class="eg-axl" text-anchor="middle">NOW</text>`;
  return `<svg data-no-i18n class="plate plate--eg plate--card" viewBox="0 0 240 170" aria-hidden="true">${g}</svg>`;
}

// PRIVATE's plate on /products — a closed dossier tied with string round two buttons, a key laid across it.
function dossier() {
  const { S, P, D, O, hatch } = plate('private');
  let g = '';
  // the shadow, the folder's back cover peeking out, the front cover
  g += hatch('<path d="M44 148 L196 144 L198 150 L46 154Z"/>', [42, 142, 200, 156], 1.4, 0.05);
  g += P([[48, 30], [192, 26], [196, 146], [52, 150]], 'eg-fine');
  g += '<path d="M40 36 L186 32 L190 142 L44 146Z" class="eg-sheet"/>' + P([[40, 36], [186, 32], [190, 142], [44, 146]]);
  // the label on the cover, two lines of a hand, a stamp
  g += P([[62, 52], [130, 50], [131, 72], [63, 74]], 'eg-fine') + S(68, 59, 118, 58, 'eg-ink2') + S(68, 66, 104, 65, 'eg-fine');
  g += '<text x="70" y="96" class="eg-axl" style="letter-spacing:.3em">PRIVATE</text>' + S(68, 100, 120, 99, 'eg-fine');
  // the string: two buttons and the cord wound between them
  g += O(150, 98, 6, 'eg-ink') + O(150, 122, 6, 'eg-ink');
  g += D('M150 98 C 162 104 162 116 150 122 C 140 116 140 104 150 98', 'eg-fine') + D('M150 122 C 146 132 136 136 126 140', 'eg-fine');
  // the key, lying across the cover: the bow (a ring with a hole), the shank, the bit
  g += '<g transform="rotate(-18 118 122)">';
  g += hatch('<circle cx="80" cy="122" r="11"/>', [68, 110, 92, 134], 1.6, 0.7) + O(80, 122, 11, 'eg-ink') + O(80, 122, 4, 'eg-ink');
  g += S(91, 120, 156, 120, 'eg-ink') + S(91, 124, 156, 124, 'eg-ink') + S(156, 120, 156, 124, 'eg-ink');
  g += P([[140, 124], [140, 131], [146, 131], [146, 127], [151, 127], [151, 124]], 'eg-ink', false);
  g += '</g>';
  return `<svg data-no-i18n class="plate plate--eg plate--card" viewBox="0 0 240 170" aria-hidden="true">${g}</svg>`;
}

console.log(JSON.stringify({ services: services(), products: products(), company: company(), fan: fan(), space: space(), private: dossier() }));
