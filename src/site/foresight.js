// The open Foresight page (/foresight): studies that look years ahead — the drivers, several plausible futures and
// the signposts that show which one is arriving (public/data/foresight.json). Free and in full, no sign-in.
// The list shows each study's essentials (the question, the main points, the futures on their two axes); «Read in
// full» opens the study's own page (/foresight?s=<id>): every driver, scenario and signpost, the charts, and its PDF —
// opened on the site first (src/site/pdfview.js), downloaded from there.
// A study's text stays in the language it was written in (data-no-i18n); the page around it is translated.
import './site.css';
import './area.css';
import './chrome.js';
import { lang as siteLang } from './i18n.js';
import { startPdfLinks } from './pdfview.js';
import { renderCharts } from './fs-charts.js';
import { esc, lab, LETTERS, summaryHtml, studyHtml } from './foresight-view.js';

/** The matrix comes alive: a quadrant pointed at (or focused, or tapped) shows its scenario beside it; on the study's
 * own page a click also brings its scenario card forward. */
function wire(root, studies) {
  root.querySelectorAll('.fs-mx').forEach((fig) => {
    const s = studies.find((x) => x.id === fig.dataset.study); if (!s) return;
    const l = lab(s); const note = fig.querySelector('.fs-mx-note'); const btns = [...fig.querySelectorAll('.fs-q4')];
    const show = (i) => {
      const c = s.scenarios[i];
      btns.forEach((b) => b.classList.toggle('on', +b.dataset.i === i));
      note.innerHTML = `<span class="fs-qh"><span class="fs-sl">${LETTERS[i]}</span>${c.weight != null ? `<em class="fs-w">${esc(c.weight)}%</em>` : ''}</span><b>${esc(c.name)}</b>${c.kind ? `<span class="fs-kind">${esc(c.kind)}</span>` : ''}<p>${esc(c.summary)}</p>${(c.signposts || []).length ? `<span class="fs-sk">${l.signs}</span><ul>${c.signposts.slice(0, 3).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<p class="fs-mx-hint">${l.pick}</p>`;
    };
    if (!fig.classList.contains('fs-mx--full')) {
      // the list opens on the heaviest future, so the panel beside the matrix is never empty
      const w = s.scenarios.map((c) => +c.weight || 0); show(w.indexOf(Math.max(...w)));
    }
    btns.forEach((b) => {
      const i = +b.dataset.i;
      b.addEventListener('mouseenter', () => show(i));
      b.addEventListener('focus', () => show(i));
      b.addEventListener('click', () => {
        show(i);
        const card = fig.closest('.fs-study')?.querySelector(`.fs-sc[data-i="${i}"]`);
        if (card && fig.classList.contains('fs-mx--full')) {
          card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
          // on a narrow screen the note beside the matrix is not shown: the card itself comes into view
          if (!note.offsetParent) card.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      });
    });
  });
}

/** The honest state before the first study: what will be here, and where to go meanwhile. */
const EMPTY = `<div class="fs-empty"><b>The first studies are in preparation.</b><p>They will be published here, each with its drivers, scenarios and signposts.</p><div class="fs-empty-a"><a class="lnk" href="/forecasts">Meanwhile — the forecasts <span class="ar">→</span></a><a class="lnk" href="/contact">Suggest a topic <span class="ar">→</span></a></div></div>`;

/** A draft preview (?drafts=1) keeps itself across the study's links. */
function keepDrafts(root) {
  if (!new URLSearchParams(location.search).has('drafts')) return;
  root.querySelectorAll('a[href^="/foresight"]').forEach((a) => { const u = new URL(a.href); u.searchParams.set('drafts', '1'); a.setAttribute('href', u.pathname + u.search); });
}

async function main() {
  const box = document.getElementById('fs-list');
  if (!box) return;
  startPdfLinks();
  let studies = [];
  try { studies = (await (await fetch('/data/foresight.json', { cache: 'no-cache' })).json()).studies || []; } catch { /* none yet */ }
  const q = new URLSearchParams(location.search);
  // each study in the site's language: Ukrainian as written, every other language its English version (as the forecasts)
  const inLang = (s) => (siteLang === 'uk' || !s?.en ? s : { ...s, ...s.en, lang: 'en', en: undefined });
  studies = studies.map(inLang).filter((s) => s && s.id && s.title && (q.has('drafts') || !s.draft))
    .sort((a, b) => String(b.revised || b.published).localeCompare(String(a.revised || a.published)));
  const id = q.get('s');
  const one = id && studies.find((s) => s.id === id || (s.aliases || []).includes(id));
  if (one) {
    // the study's own page: the study alone, in full
    document.body.classList.add('fs-single');
    document.title = `${one.short || one.title} · Foresight · Reaction Core`;
    box.innerHTML = `<a class="tm-back" href="/foresight">← Foresight</a>${studyHtml(one)}`;
    wire(box, [one]);
    keepDrafts(box);
    renderCharts(box, one.charts || [], lab(one).loc);
    window.scrollTo(0, 0);
    return;
  }
  box.innerHTML = studies.length ? studies.map(summaryHtml).join('') : EMPTY;
  wire(box, studies);
  keepDrafts(box);
  const meta = document.getElementById('fs-meta');
  if (meta) meta.textContent = studies.length ? String(studies.length) : '';
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
if (typeof document !== 'undefined') main();
