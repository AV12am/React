// The Foresight page as HTML (pure — tested in scripts/test/foresight.test.mjs): one study, read top to bottom —
// its signposts and checkpoints, the study at a glance, the key judgements, the probability chain, the four
// scenarios, the warning chain link by link, the outlook to 2035 and, last, the bottom line; then the full text (PDF).
// The page around it (src/site/foresight.js) brings it in and makes the figures answer the pointer.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const L = {
  uk: { loc: 'uk-UA', horizon: 'Горизонт', asof: 'Дані станом на', pdf: 'Повний текст · PDF', cite: 'Як цитувати', today: 'Сьогодні', toCp: (n) => `до наступної контрольної точки — ${n} ${n % 10 === 1 && n % 100 !== 11 ? 'день' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'дні' : 'днів'}`, passed: 'перевірено', tab: 'Сценарії', product: 'добуток', weight: 'вага', open: 'Відкрити форсайт', covHint: 'Наведіть на сценарій — з’явиться його вага й суть; клік відкриває сценарій нижче.', back: '← Форсайт', checks: 'Контрольні точки', cover: 'Обкладинка: чотири майбутні на двох осях, кожен ромб — один відсоток ваги' },
  en: { loc: 'en-GB', horizon: 'Horizon', asof: 'Data as of', pdf: 'Full text · PDF', cite: 'Cite as', today: 'Today', toCp: (n) => `${n} ${n === 1 ? 'day' : 'days'} to the next checkpoint`, passed: 'checked', tab: 'Scenarios', product: 'product', weight: 'weight', open: 'Open the foresight', covHint: 'Point at a scenario to see its weight and gist; a click opens it below.', back: '← Foresight', checks: 'Checkpoints', cover: 'Cover: four futures on two axes, each diamond one per cent of weight' },
};
export const lab = (s) => L[s.lang] || L.en;
const DAY = 86400000;
const t = (d) => Date.parse(`${d}T12:00:00Z`);
const longDate = (d, s) => new Date(t(d)).toLocaleDateString(lab(s).loc, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortDate = (d, s) => new Date(t(d)).toLocaleDateString(lab(s).loc, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const monthYear = (d, s) => new Date(t(d)).toLocaleDateString(lab(s).loc, { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const num = (x, s, d = 2) => x.toLocaleString(lab(s).loc, { minimumFractionDigits: d, maximumFractionDigits: d });
const PDF_SVG = '<svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><path d="M3 1h7l4 4v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1Z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M10 1v4h4" fill="none" stroke="currentColor" stroke-width="1.2"/><text x="8" y="13.5" text-anchor="middle" font-size="4.6" font-weight="700" fill="currentColor" font-family="Inter, sans-serif">PDF</text></svg>';
const pdfBtn = (s) => (s.pdf ? `<a class="fsx-pdf" href="${esc(s.pdf)}" data-pdf-view="${esc(s.title)}">${PDF_SVG}<span>${lab(s).pdf}${s.pages ? ` · ${esc(s.pages)}` : ''}</span></a>` : '');
const sec = (id, kicker, title, lead, body) => `<section class="fsx-sec" id="${id}">${kicker ? `<span class="fsx-k">${esc(kicker)}</span>` : ''}${title ? `<h2>${esc(title)}</h2>` : ''}${lead ? `<p class="fsx-lead">${esc(lead)}</p>` : ''}${body}</section>`;
const fig = (title, sub, body, src) => `<figure class="fsx-fig"><figcaption><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</figcaption>${body}${src ? `<p class="fsx-src">${esc(src)}</p>` : ''}</figure>`;

/** The two checkpoints and the horizon, with the ten signposts read at each (the study's chapter 12, in brief). */
export function indicatorsHtml(s, now = Date.now()) {
  const ind = s.indicators; if (!ind) return '';
  const l = lab(s);
  const start = t(s.published); const end = t(ind.checkpoints[ind.checkpoints.length - 1].date);
  const at = (ms) => Math.max(0, Math.min(100, ((ms - start) / (end - start)) * 100));
  const next = ind.checkpoints.find((c) => t(c.date) >= now - DAY / 2);
  const days = next ? Math.max(0, Math.round((t(next.date) - now) / DAY)) : 0;
  const arrow = (i) => (i.dir === 'risk' ? '↑' : i.dir === 'up' ? '↑' : '↓');
  const chip = (i) => `<li class="fsx-chip fsx-p-${esc(i.param)}" title="${esc(i.full)}" tabindex="0"><span class="fsx-chip-h"><b>${esc(i.id)}</b><i>${esc(i.param === 'R' ? (s.lang === 'uk' ? 'ризик' : 'risk') : i.param === 'A' ? 'A' : 'B')} ${arrow(i)}${i.k ? ` ×${i.k}` : ''}</i></span><span class="fsx-chip-l">${esc(i.label)}</span><span class="fsx-chip-f">${esc(i.full)}</span></li>`;
  const cols = ind.checkpoints.map((c) => {
    const items = ind.items.filter((i) => i.by === new Date(t(c.date)).getUTCFullYear());
    const done = t(c.date) < now;
    return `<div class="fsx-cp${done ? ' is-done' : ''}"><span class="fsx-cp-h"><i></i><b>${esc(c.label)}</b><span>${c.date.endsWith('12-31') && c === ind.checkpoints[ind.checkpoints.length - 1] ? new Date(t(c.date)).getUTCFullYear() : shortDate(c.date, s)}${done ? ` · ${l.passed}` : ''}</span></span><ul>${items.map(chip).join('')}</ul></div>`;
  }).join('');
  return `<section class="fsx-ind" aria-labelledby="fsx-ind-t"><div class="fsx-ind-l">
<div class="fsx-ind-top"><span class="fsx-k" id="fsx-ind-t">${esc(ind.title)}</span>${next ? `<span class="fsx-ind-next">${esc(l.toCp(days))}</span>` : ''}</div>
<div class="fsx-tl" aria-hidden="true"><span class="fsx-tl-fill" style="width:${at(now).toFixed(1)}%"></span>${ind.checkpoints.map((c) => `<i class="fsx-tl-cp" style="left:${at(t(c.date)).toFixed(1)}%"></i>`).join('')}<span class="fsx-tl-now" style="left:${at(now).toFixed(1)}%"><em>${l.today}</em></span></div>
<div class="fsx-cps">${cols}</div>
<p class="fsx-ind-lead">${esc(ind.lead)} <span class="fsx-ind-key">${Object.entries(ind.params).map(([k, v]) => `<span class="fsx-p-${esc(k)}"><i></i>${esc(v)}</span>`).join('')}</span></p>
</div><div class="fsx-ind-r">${coverSvg(s)}<p class="fsx-cov-note" aria-live="polite">${esc(l.covHint)}</p></div>
</section>`;
}

const KEYS = ['AW', 'CN', 'AP', 'FD'];
const sc = (s, key) => s.scenarios.items.find((x) => x.key === key);

function briefHtml(s) {
  const b = s.brief;
  const bar = KEYS.map((k) => { const x = sc(s, k); return `<div class="fsx-wseg fsx-s-${k}" style="flex:${x.weight} 1 0" data-s="${k}" title="${esc(x.quad)}"><span class="fsx-wname">${esc(x.name)}</span><span class="fsx-wbox">${x.weight}%</span></div>`; }).join('');
  const stats = (list, cls) => `<div class="fsx-stats ${cls}">${list.map((e) => `<div><b>${esc(e.value)}</b><p>${esc(e.text)}</p>${e.src ? `<span>${esc(e.src)}</span>` : ''}</div>`).join('')}</div>`;
  return sec('brief', b.kicker, '', '', `<p class="fsx-big">${esc(b.lead)}</p>
<div class="fsx-row-h"><span class="fsx-k">${esc(b.weightsTitle)}</span><span class="fsx-k">${esc(b.sum)}</span></div><div class="fsx-wbar">${bar}</div>
<div class="fsx-row-h"><span class="fsx-k">${esc(b.evidenceTitle)}</span></div>${stats(b.evidence, 'fsx-stats--4')}
<div class="fsx-row-h"><span class="fsx-k">${esc(b.judgementTitle)}</span></div>${stats(b.judgement, 'fsx-stats--3')}
<div class="fsx-row-h"><span class="fsx-k">${esc(b.actionsTitle)}</span></div><ol class="fsx-acts">${b.actions.map((a, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span>${esc(a)}</li>`).join('')}</ol>`);
}

function bottomHtml(s) {
  const b = s.bottom;
  return sec('bottom-line', b.kicker, b.title, b.lead, `<ol class="fsx-points">${b.points.map((p, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><b>${esc(p.title)}</b><p>${esc(p.text)}</p></li>`).join('')}</ol>`);
}

function judgementsHtml(s) {
  const j = s.judgements;
  const row = (it, i) => `<li class="fsx-j" tabindex="0"><span class="fsx-jn">${i + 1}</span><p>${esc(it.text)}</p>
<div class="fsx-jp"><b>${esc(it.word)}</b><span class="fsx-track"><i style="left:${it.lo}%;width:${it.hi - it.lo}%"></i>${it.point != null ? `<s style="left:${it.point}%"></s>` : ''}</span><span class="fsx-ticks"><em>0</em><em>50</em><em>100%</em></span></div>
<div class="fsx-jc"><span class="fsx-dia" aria-label="${esc(it.confWord)}">${'◆'.repeat(it.conf)}${'◇'.repeat(3 - it.conf)}</span><span>${esc(it.confWord)}</span></div></li>`;
  return sec('judgements', '', j.title, j.lead, `<div class="fsx-jhead"><span>#</span><span>${esc(j.cols[0])}</span><span>${esc(j.cols[1])}</span><span>${esc(j.cols[2])}</span></div><ol class="fsx-js">${j.items.map(row).join('')}</ol><p class="fsx-src">${esc(j.note)}</p>`);
}

/** The probability chain: capability (A), then the route to decision given it (B1, B2); each path's product is its weight. */
export function chainWeights(c) {
  return { AW: c.A * c.B1, AP: c.A * (1 - c.B1), FD: (1 - c.A) * c.B2, CN: (1 - c.A) * (1 - c.B2) };
}
const pct = (x, s) => `${Math.round(x * 100).toLocaleString(lab(s).loc)}%`;

/** The probability chain as a tree (the study's figure 5.1): from the root, capability on rare events splits into two
 * branches, each splits again by the route to decision, and each path ends in its scenario's weight. A branch is as
 * thick as the share of probability that flows along it; pointing at a scenario picks out its whole path. On a narrow
 * screen the same tree reads as a list. */
function chainHtml(s) {
  const c = s.chain; const w = chainWeights(c); const L2 = c.labels;
  const W = 1180; const H = 340; const X0 = 28; const XA = 380; const XL = 790; const BAR = 300;
  const YA = { A: 104, notA: 262 }; const YL = { AW: 62, AP: 146, FD: 220, CN: 304 };
  const max = Math.max(...Object.values(w));
  const curve = (x1, y1, x2, y2) => { const m = (x2 - x1) * 0.48; return `M${x1} ${y1}C${x1 + m} ${y1} ${x2 - m} ${y2} ${x2} ${y2}`; };
  const sw = (mass) => (1 + mass * 14).toFixed(2);
  const first = [['A', c.A, ['AW', 'AP'], L2.A, true], ['notA', 1 - c.A, ['FD', 'CN'], L2.notA, false]];
  const second = [['AW', 'A', c.B1, L2.human, true], ['AP', 'A', 1 - c.B1, L2.machine, false], ['FD', 'notA', c.B2, L2.human, true], ['CN', 'notA', 1 - c.B2, L2.machine, false]];
  const k = (keys) => keys.map((x) => `k-${x}`).join(' ');
  let g = `<text x="${X0}" y="16" class="tl-h">${esc(c.steps[0])}</text><text x="${XA + 24}" y="16" class="tl-h">${esc(c.steps[1])}</text><text x="${XL + 12}" y="16" class="tl-h">${esc(c.steps[2])}</text>`;
  for (const [id, p, keys, name, up] of first) {
    g += `<path class="tl-b ${k(keys)}" d="${curve(X0, 183, XA, YA[id])}" stroke-width="${sw(p)}"/>`;
    g += `<text class="tl-n ${k(keys)}" x="${XA - 14}" y="${up ? YA[id] - 16 : YA[id] + 28}" text-anchor="end">${esc(name)} <tspan class="tl-p">${pct(p, s)}</tspan></text>`;
  }
  for (const [key, from, p, name, up] of second) {
    const y = YL[key]; const x = sc(s, key);
    g += `<path class="tl-b ${k([key])}" d="${curve(XA, YA[from], XL, y)}" stroke-width="${sw(w[key])}"/>`;
    g += `<text class="tl-n ${k([key])}" x="${XL - 14}" y="${up ? y - 14 : y + 26}" text-anchor="end">${esc(name)} <tspan class="tl-p">${pct(p, s)}</tspan></text>`;
    const bw = (w[key] / max) * BAR;
    g += `<g class="tl-leaf ${k([key])}" data-s="${key}" tabindex="0"><rect class="tl-hit" x="${XL}" y="${y - 30}" width="${W - XL}" height="46"/><text class="tl-s" x="${XL + 12}" y="${y - 12}">${esc(x.name)}</text><rect class="fsx-s-${key} tl-bar" x="${XL + 12}" y="${y - 4}" width="${bw.toFixed(1)}" height="9" rx="2"/><text class="tl-w" x="${(XL + 24 + bw).toFixed(1)}" y="${y + 5}">${x.weight}%</text></g>`;
  }
  g += `<circle class="tl-dot" cx="${X0}" cy="183" r="5"/><circle class="tl-dot k-AW k-AP" cx="${XA}" cy="${YA.A}" r="4"/><circle class="tl-dot k-FD k-CN" cx="${XA}" cy="${YA.notA}" r="4"/>`;
  const svg = `<svg class="fsx-tree" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.fig)}">${g}</svg>`;
  // the same tree, as a list, for a narrow screen
  const list = `<div class="fsx-tree-m">${first.map(([id, p, , name]) => `<div class="ftm-g"><b>${esc(name)} <em>${pct(p, s)}</em></b>${second.filter((r) => r[1] === id).map(([key, , q, label]) => { const x = sc(s, key); return `<div class="ftm-r" data-s="${key}"><span>${esc(label)} ${pct(q, s)}</span><b>${esc(x.name)}</b><i><s class="fsx-s-${key}" style="width:${((w[key] / max) * 100).toFixed(1)}%"></s></i><em>${x.weight}%</em></div>`; }).join('')}</div>`).join('')}</div>`;
  return sec('chain', c.kicker, c.title, c.lead, fig(c.fig, c.sub, svg + list, `${c.products}. ${c.source}`) + `<p class="fsx-note">${esc(c.conclusion)}</p>`);
}

const QUAD = { 'low-high': 0, 'high-high': 1, 'low-low': 2, 'high-low': 3 };
/** Where each scenario sits on the 2×2: top-left, top-right, bottom-left, bottom-right (pure — tested). */
export function quadrants(items) {
  const cells = [null, null, null, null];
  items.forEach((x) => { const q = QUAD[`${x.axes[0]}-${x.axes[1]}`]; if (q != null && !cells[q]) cells[q] = x; });
  return cells;
}

function scenariosHtml(s) {
  const S = s.scenarios; const L2 = S.labels; const ax = S.axes; const n = S.items.length;
  const maxW = Math.max(...S.items.map((x) => x.weight));
  const cell = (x) => `<button type="button" class="fsx-q" data-s="${x.key}"><b>${esc(x.name)}</b><em>${x.weight}%</em><span class="fsx-q-k">${esc(x.kind)}</span><p>${esc(x.quad)}</p><i class="fsx-sq fsx-s-${x.key}" style="--side:${Math.sqrt(x.weight / maxW).toFixed(3)}"></i></button>`;
  const matrix = `<div class="fsx-mx"><div class="fsx-mx-y"><b>${esc(ax.yLow)}</b><span>${esc(ax.y)}</span><b>${esc(ax.yHigh)} →</b></div><div class="fsx-mx-c">${quadrants(S.items).map(cell).join('')}</div><div class="fsx-mx-x"><b>${esc(ax.xLow)}</b><span>${esc(ax.x)}</span><b>${esc(ax.xHigh)} →</b></div></div>`;
  const tabs = `<div class="fsx-tabs" role="tablist" aria-label="${esc(lab(s).tab)}">${S.items.map((x, i) => `<button type="button" role="tab" id="fsx-tab-${x.key}" aria-controls="fsx-sc-${x.key}" aria-selected="${i === 0}" data-s="${x.key}"><span>${i + 1}</span>${esc(x.name)}<em>${x.weight}%</em></button>`).join('')}</div>`;
  const art = (x, i) => `<article class="fsx-sc" id="fsx-sc-${x.key}" role="tabpanel" aria-labelledby="fsx-tab-${x.key}"${i ? ' hidden' : ''}>
<span class="fsx-k">${esc(L2.scenario)} ${i + 1} ${esc(L2.of)} ${n} · ${esc(x.kind)}</span>
<div class="fsx-sc-h"><h3>${esc(x.name)}</h3><div class="fsx-sc-w"><b>${x.weight}%</b><span>${esc(L2.weight)}</span><i><s class="fsx-s-${x.key}" style="width:${x.weight}%"></s></i></div></div>
<p class="fsx-sc-lead"><b>${esc(L2.in2032)}</b> ${esc(x.y2032)}</p>
<div class="fsx-sc-cols"><div><span class="fsx-k">${esc(L2.path)}</span><ol class="fsx-path">${x.path.map(([y, tx]) => `<li><b>${esc(y)}</b><span>${esc(tx)}</span></li>`).join('')}</ol></div>
<div class="fsx-sc-side"><span class="fsx-k">${esc(L2.work)}</span><p>${esc(x.work)}</p><span class="fsx-k">${esc(L2.gains)}</span><p>${esc(x.gains)}</p><span class="fsx-k">${esc(L2.risk)}</span><p class="fsx-risk">${esc(x.risk)}</p><span class="fsx-k">${esc(L2.signs)}</span><p>${esc(x.signs)}</p></div></div>
</article>`;
  return sec('scenarios', S.kicker, S.title, S.lead, fig(S.fig, S.sub, matrix, S.source) + tabs + S.items.map(art).join(''));
}

function linksHtml(s) {
  const k = s.links; const tb = k.table;
  const steps = `<div class="fsx-links"><span class="fsx-br fsx-br-gain">${esc(k.gain)}</span><span class="fsx-br fsx-br-div">${esc(k.diverge)}</span>${k.steps.map((x, i) => `<div class="fsx-link${i >= 3 && i <= 5 ? ' is-div' : i >= 1 && i <= 2 ? ' is-gain' : ''}"><span>${String(i + 1).padStart(2, '0')}</span><b>${esc(x)}</b>${i >= 1 && i <= 2 ? `<em class="fsx-link-t">${esc(k.gain)}</em>` : i >= 3 && i <= 5 ? `<em class="fsx-link-t">${esc(k.diverge)} · ${esc(k.failed)}</em>` : ''}</div>`).join('')}<span class="fsx-br fsx-br-fail">${esc(k.failed)}</span></div>`;
  const head = `<tr><th scope="col">${esc(tb.head)}</th>${KEYS.map((key) => `<th scope="col" data-s="${key}">${esc(sc(s, key).name)}</th>`).join('')}</tr>`;
  const rows = tb.rows.map((r, i) => `<tr><th scope="row">${esc(r)}</th>${KEYS.map((key) => `<td class="fsx-h-${tb.shade[key][i]}" data-s="${key}">${esc(tb.cells[key][i])}</td>`).join('')}</tr>`).join('');
  const legend = `<ul class="fsx-leg">${Object.entries(tb.legend).map(([c, tx]) => `<li><i class="fsx-h-${c}"></i>${esc(tx)}</li>`).join('')}</ul>`;
  const table = `<figure class="fsx-fig"><figcaption><b>${esc(tb.title)}</b>${tb.sub ? `<span>${esc(tb.sub)}</span>` : ''}</figcaption><div class="fsx-tbw"><table class="fsx-tb">${head}${rows}</table></div>${legend}<p class="fsx-src">${esc(tb.note)}</p></figure>`;
  return sec('warning-chain', k.kicker, k.title, k.lead, fig(k.fig, k.sub, steps, '') + table + `<div class="fsx-concl"><span class="fsx-k">${esc(k.conclusionTitle)}</span><p>${esc(k.conclusion)}</p></div>`);
}

function outlookHtml(s) {
  const o = s.outlook;
  return sec('outlook', o.kicker, o.title, o.lead, `<div class="fsx-ol">${o.items.map((x) => `<div class="fsx-ol-i"><i class="fsx-s-${x.key}"></i><b>${esc(x.name)}</b><p>${esc(x.text)}</p></div>`).join('')}</div><p class="fsx-thread">${esc(o.thread)}</p>`);
}

/** The whole study, top to bottom. `now` places «today» on the checkpoints' line. */
export function studyHtml(s, now = Date.now()) {
  const l = lab(s);
  return `<article class="fsx" id="${esc(s.id)}" lang="${esc(s.lang || 'en')}" data-no-i18n>
<a class="fsx-back" href="/foresight">${l.back}</a>
<header class="fsx-head"><span class="fsx-k">${esc(monthYear(s.published, s))}</span>
<h1>${esc(s.title)}</h1>${s.subtitle ? `<p class="fsx-subt">${esc(s.subtitle)}</p>` : ''}
<div class="fsx-meta"><span>${l.horizon} · ${esc(s.horizon)}</span><span>${l.asof} ${longDate(s.asof || s.published, s)}</span>${pdfBtn(s)}</div></header>
${indicatorsHtml(s, now)}
${briefHtml(s)}
${judgementsHtml(s)}
${chainHtml(s)}
${scenariosHtml(s)}
${linksHtml(s)}
${outlookHtml(s)}
${bottomHtml(s)}
<footer class="fsx-end">${pdfBtn(s)}${s.cite ? `<p><span class="fsx-k">${l.cite}</span>${esc(s.cite)}</p>` : ''}</footer>
</article>`;
}

/** The cover's picture, drawn again: the two axes and each future as a block of diamonds, one per per cent of its
 * weight (as on the PDF's cover) — five across, growing away from the horizontal axis. */
export function coverSvg(s) {
  const S = s.scenarios; const c = s.cover || {};
  const COL = { AW: '#f0f0f0', AP: '#b4b4b4', FD: '#858585', CN: '#6a6a6a' };
  const step = 27.5; const d = 8.2;
  const dia = (x, y, fill) => `<path d="M${x} ${(y - d).toFixed(1)}L${(x + d).toFixed(1)} ${y}L${x} ${(y + d).toFixed(1)}L${(x - d).toFixed(1)} ${y}Z" fill="${fill}"/>`;
  const split = (name) => { // two lines on the cover where the name is long (as the Ukrainian cover sets it)
    if (s.lang !== 'uk' || name.length <= 12 || !name.includes(' ')) return [name];
    const mid = name.length / 2; let best = -1;
    for (let i = name.indexOf(' '); i >= 0; i = name.indexOf(' ', i + 1)) if (best < 0 || Math.abs(i - mid) < Math.abs(best - mid)) best = i;
    return [name.slice(0, best), name.slice(best + 1)];
  };
  const label = (lines, x, y, up) => lines.map((ln, i) => `<text x="${x}" y="${up ? y - (lines.length - 1 - i) * 15 : y + i * 15}" text-anchor="middle" class="fsc-n">${esc(ln.toUpperCase())}</text>`).join('');
  const block = (x) => {
    const top = x.axes[1] === 'high'; const right = x.axes[0] === 'high';
    const cols = right ? [443, 470.5, 498, 525.5, 553] : [272, 299.5, 327, 354.5, 382];
    const rows = Math.round(x.weight / 5);
    let g = '';
    for (let r = 0; r < rows; r++) for (const cx of cols) g += dia(cx, top ? 412 - r * step : 472 + r * step, COL[x.key] || '#999');
    const cx = (cols[0] + cols[4]) / 2;
    const lines = split(x.name);
    g += top ? label(lines, cx, 412 - (rows - 1) * step - 21, true) : label(lines, cx, 472 + (rows - 1) * step + 33, false);
    const y0 = top ? 412 - (rows - 1) * step - 52 : 460; const y1 = top ? 424 : 472 + (rows - 1) * step + 52;
    return `<g class="fsc-q" data-s="${x.key}" tabindex="0" role="button" aria-label="${esc(x.name)} ${x.weight}%"><rect class="fsc-hit" x="${cols[0] - 16}" y="${y0}" width="${cols[4] - cols[0] + 32}" height="${y1 - y0}"/>${g}</g>`;
  };
  return `<svg class="fsc" viewBox="96 120 640 640" role="img" aria-label="${esc(lab(s).cover)}">
<path d="M413 135V748M106 442H720" stroke="#3a3a3a" stroke-width="1" fill="none"/>
<text x="423" y="146" class="fsc-a">${esc((c.top || '').toUpperCase())}</text><text x="423" y="744" class="fsc-a">${esc((c.bottom || '').toUpperCase())}</text>
<text x="108" y="432" class="fsc-a">${esc((c.left || '').toUpperCase())}</text><text x="718" y="432" class="fsc-a" text-anchor="end">${esc((c.right || '').toUpperCase())}</text>
${S.items.map(block).join('')}</svg>`;
}

/** A study in the Foresight list: one wide, low card — the study's name, its line and the four weights on the left,
 * the cover on the right; the whole card opens the study. */
export function cardHtml(s) {
  const l = lab(s); const href = `/foresight?s=${encodeURIComponent(s.id)}`;
  return `<article class="fsl-card" lang="${esc(s.lang || 'en')}" data-no-i18n>
<div class="fsl-txt"><span class="fsx-k">${esc(monthYear(s.published, s))} · ${l.horizon} ${esc(s.horizon)}</span>
<h2><a href="${href}">${esc(s.title)}</a></h2>${s.subtitle ? `<p class="fsl-sub">${esc(s.subtitle)}</p>` : ''}
<div class="fsl-row"><ul class="fsl-w">${s.scenarios.items.map((x) => `<li><i class="fsx-s-${x.key}"></i><b>${x.weight}%</b>${esc(x.name)}</li>`).join('')}</ul><span class="fsl-open">${l.open} <span class="ar">→</span></span></div></div>
<div class="fsl-cover">${coverSvg(s)}</div>
</article>`;
}
