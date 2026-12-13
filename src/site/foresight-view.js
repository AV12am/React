// Foresight's views as HTML (pure — tested in scripts/test/foresight.test.mjs): a study's essentials for the list,
// the study in full for its own page, and the 2×2 matrix of its futures. The page itself: src/site/foresight.js.
import { chartHtml } from './fs-charts.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const L = {
  uk: { loc: 'uk-UA', horizon: 'Горизонт', published: 'Опубліковано', revised: 'Переглянуто', checks: 'Контрольні точки', across: 'по горизонталі', up: 'по вертикалі', drivers: 'Рушії', certain: 'визначений', open: 'невизначений', certainty: 'визначеність', axis: 'вісь сценаріїв', scenarios: 'Чотири сценарії до 2032 року', scenariosGeneric: 'Сценарії', signs: 'Ранні індикатори', risk: 'Головний ризик', impl: 'Що далі', keys: 'Головне', full: 'Відкрити повністю', pdf: 'Відкрити PDF', pdfFull: 'Повний текст · PDF', matrix: 'Чотири майбутні · дві осі · ваги', charts: 'Судження й дані', actions: 'Дії без жалю · окупаються в усіх чотирьох майбутніх', weight: 'вага', pick: 'Наведіть або торкніться квадранта — тут з’явиться його сценарій.', bottom: 'Головний висновок', asof: 'Дані станом на' },
  en: { loc: 'en-GB', horizon: 'Horizon', published: 'Published', revised: 'Revised', checks: 'Checkpoints', across: 'across', up: 'up', drivers: 'Drivers', certain: 'certain', open: 'uncertain', certainty: 'certainty', axis: 'scenario axis', scenarios: 'Four scenarios to 2032', scenariosGeneric: 'Scenarios', signs: 'Early signposts', risk: 'Main risk', impl: 'What comes next', keys: 'In brief', full: 'Read in full', pdf: 'Open PDF', pdfFull: 'Full text · PDF', matrix: 'Four futures · two axes · weights', charts: 'Judgements and data', actions: 'No-regret actions · pay off in all four futures', weight: 'weight', pick: 'Point at or tap a quadrant — its scenario appears here.', bottom: 'Bottom line', asof: 'Data as of' },
};
export const lab = (s) => L[s.lang] || L.en;
const day = (d, s) => { const t = Date.parse(`${d}T12:00:00Z`); return Number.isNaN(t) ? esc(d) : new Date(t).toLocaleDateString(lab(s).loc, { day: 'numeric', month: 'long', year: 'numeric' }); };
const dmy = (d, s) => { const t = Date.parse(`${d}T12:00:00Z`); return Number.isNaN(t) ? esc(d) : new Date(t).toLocaleDateString(lab(s).loc, { day: '2-digit', month: '2-digit', year: 'numeric' }); };
// The scenarios are numbered as the studies number them («Scenario 1 of 4»)
export const LETTERS = '12345678';
const PDF_SVG = '<svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><path d="M3 1h7l4 4v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1Z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M10 1v4h4" fill="none" stroke="currentColor" stroke-width="1.2"/><text x="8" y="13.5" text-anchor="middle" font-size="4.6" font-weight="700" fill="currentColor" font-family="Inter, sans-serif">PDF</text></svg>';
const pdfIcon = (s) => (s.pdf ? `<a class="tm-pdf" href="${esc(s.pdf)}" data-pdf-view="${esc(s.title)}" title="${esc(lab(s).pdf)}" aria-label="${esc(lab(s).pdf)}">${PDF_SVG}</a>` : '');
const head = (s) => `<div class="fs-sh"><span>${lab(s).horizon} · ${esc(s.horizon)}${(s.checkpoints || []).length ? ` · ${lab(s).checks} ${s.checkpoints.map((d) => dmy(d, s)).join(', ')}` : ''}</span><span>${lab(s).published} ${day(s.published, s)}${s.revised ? ` · ${lab(s).revised} ${day(s.revised, s)}` : ''}</span></div>`;
const weight = (c) => (c.weight != null ? `<em class="fs-w">${esc(c.weight)}%</em>` : '');

// The quadrant of each scenario on the two axes: x (the first axis) low|high, y (the second) low|high.
const QUAD = { 'low-high': 0, 'high-high': 1, 'low-low': 2, 'high-low': 3 };
/** Where each scenario sits on the 2×2 (its `axes`: ["low"|"high", "low"|"high"]); in the given order otherwise (pure — tested). */
export function quadrants(s) {
  const cells = [null, null, null, null];
  (s.scenarios || []).slice(0, 4).forEach((c, i) => {
    const q = Array.isArray(c.axes) ? QUAD[`${c.axes[0]}-${c.axes[1]}`] : undefined;
    if (q != null && cells[q] == null) cells[q] = i;
  });
  (s.scenarios || []).slice(0, 4).forEach((c, i) => { if (!cells.includes(i)) cells[cells.indexOf(null)] = i; });
  return cells;
}

/** The scenario matrix: the two most uncertain drivers as axes, a future in each quarter (interactive: see wire()). */
export function matrixHtml(s, { full = false } = {}) {
  const ax = s.axes || [];
  if (ax.length < 2 || (s.scenarios || []).length < 4) return '';
  const l = lab(s);
  const cells = quadrants(s).map((i) => { const c = s.scenarios[i]; return `<button type="button" class="fs-q4" data-i="${i}"><span class="fs-qh"><span class="fs-sl">${LETTERS[i]}</span>${weight(c)}</span><b>${esc(c.name)}</b>${c.tagline ? `<i>${esc(c.tagline)}</i>` : ''}</button>`; }).join('');
  return `<figure class="fs-mx${full ? ' fs-mx--full' : ''}" data-study="${esc(s.id)}">
<figcaption class="fs-sk">${l.matrix}</figcaption>
<div class="fs-mx-w">
<div class="fs-mx-g">
<span class="fs-ax fs-ax-t"><em>↑ ${esc(ax[1].high)}</em></span>
<div class="fs-mx-c">${cells}</div>
<span class="fs-ax fs-ax-b"><em>← ${esc(ax[0].low)}</em><em>↓ ${esc(ax[1].low)}</em><em>${esc(ax[0].high)} →</em></span>
<span class="fs-ax-key">${l.across} — ${esc(ax[0].name)} · ${l.up} — ${esc(ax[1].name)}</span>
</div>
<div class="fs-mx-note" aria-live="polite"><p class="fs-mx-hint">${l.pick}</p></div>
</div></figure>`;
}

/** A study's essentials, as the list shows them: the question, the main points, the matrix, «Read in full». */
export function summaryHtml(s) {
  const l = lab(s);
  const href = `/foresight?s=${encodeURIComponent(s.id)}`;
  const keys = (s.keys || []).slice(0, 4).map((k) => `<li>${esc(k)}</li>`).join('');
  const names = (s.scenarios || []).map((c, i) => `<li><span class="fs-sl">${LETTERS[i] || i + 1}</span>${esc(c.name)}</li>`).join('');
  return `<article class="fs-study fs-study--sum" id="${esc(s.id)}" lang="${esc(s.lang || 'en')}" data-no-i18n>
${head(s)}
<h3><a href="${href}">${esc(s.title)}</a></h3>${s.question ? `<p class="fs-q">${esc(s.question)}</p>` : ''}
${s.summary ? `<p class="fs-sum">${esc(s.summary)}</p>` : ''}
${keys ? `<span class="fs-sk">${l.keys}</span><ul class="fs-keys">${keys}</ul>` : ''}
${matrixHtml(s) || (names ? `<span class="fs-sk">${l.scenariosGeneric}</span><ul class="fs-names">${names}</ul>` : '')}
<div class="fs-act"><a class="lnk fs-full" href="${href}">${l.full} <span class="ar">→</span></a>${pdfIcon(s)}</div>
</article>`;
}

/** One study in full: the bottom line, the matrix, the scenarios, the judgements and charts, the drivers, the actions. */
export function studyHtml(s) {
  const l = lab(s);
  const drivers = (s.drivers || []).map((d) => `<li${d.axis ? ' class="is-axis"' : ''}><b>${esc(d.name)}</b><span class="fs-dk">${d.level ? `${l.certainty}: ${esc(d.level)}` : d.certain ? l.certain : l.open}${d.axis ? ` · ${l.axis}` : ''}</span>${d.note ? `<p>${esc(d.note)}</p>` : ''}</li>`).join('');
  const scen = (s.scenarios || []).map((c, i) => `<div class="fs-sc" data-i="${i}"><span class="fs-qh"><span class="fs-sl">${LETTERS[i] || i + 1}</span>${weight(c)}</span><b>${esc(c.name)}</b>${c.kind ? `<span class="fs-kind">${esc(c.kind)}</span>` : ''}<p>${esc(c.summary)}</p>${
    c.risk ? `<span class="fs-sk">${l.risk}</span><p class="fs-risk">${esc(c.risk)}</p>` : ''}${
    (c.signposts || []).length ? `<span class="fs-sk">${l.signs}</span><ul>${c.signposts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`).join('');
  const charts = (s.charts || []).map((c, k) => chartHtml(c, `${s.id}-c${k}`, l.loc)).join('');
  const actions = (s.actions || []).map((a, i) => `<li><span class="fs-an">${String(i + 1).padStart(2, '0')}</span>${esc(a)}</li>`).join('');
  return `<article class="fs-study fs-study--full" id="${esc(s.id)}" lang="${esc(s.lang || 'en')}" data-no-i18n>
<div class="fs-top">${head(s)}${pdfIcon(s)}</div>
<h3>${esc(s.title)}</h3>${s.question ? `<p class="fs-q">${esc(s.question)}</p>` : ''}
${s.summary ? `<span class="fs-sk">${l.bottom}</span><p class="fs-sum">${esc(s.summary)}</p>` : ''}
${(s.keys || []).length ? `<span class="fs-sk">${l.keys}</span><ul class="fs-keys">${s.keys.map((k) => `<li>${esc(k)}</li>`).join('')}</ul>` : ''}
${matrixHtml(s, { full: true })}
${scen ? `<span class="fs-sk">${(s.scenarios || []).length === 4 && s.horizon ? l.scenarios.replace('2032', s.horizon) : l.scenariosGeneric}</span><div class="fs-scs">${scen}</div>` : ''}
${charts ? `<span class="fs-sk">${l.charts}</span><div class="fs-charts">${charts}</div>` : ''}
${drivers ? `<span class="fs-sk">${l.drivers}</span><ul class="fs-drv">${drivers}</ul>` : ''}
${actions ? `<span class="fs-sk">${l.actions}</span><ol class="fs-acts">${actions}</ol>` : ''}
${s.implications ? `<span class="fs-sk">${l.impl}</span><p>${esc(s.implications)}</p>` : ''}
${s.pdf ? `<div class="fs-act fs-act--end"><a class="fs-pdfbtn" href="${esc(s.pdf)}" data-pdf-view="${esc(s.title)}">${PDF_SVG}<span>${l.pdfFull}${s.pages ? ` · ${esc(s.pages)}` : ''}</span></a>${s.asof ? `<span class="fs-asof">${l.asof} ${day(s.asof, s)}</span>` : ''}</div>` : ''}
</article>`;
}
