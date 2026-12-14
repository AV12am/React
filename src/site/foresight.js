// The open Foresight page: /foresight lists the studies, each as one wide card with its cover; /foresight?s=<id> is the
// study itself, read top to bottom (public/data/foresight.json; the HTML is built by src/site/foresight-view.js). Free and in full, no sign-in. Its PDF opens on the site first
// (src/site/pdfview.js) and is downloaded from there. The study stays in the language it was written in (data-no-i18n):
// Ukrainian on the Ukrainian site, its English version in every other language.
import './site.css';
import './area.css';
import './chrome.js';
import { lang as siteLang } from './i18n.js';
import { startPdfLinks } from './pdfview.js';
import { studyHtml, cardHtml } from './foresight-view.js';

/** The figures answer the pointer: the chain lights a path, the matrix and the tabs open a scenario, the table a column. */
function wire(root) {
  // the scenarios: a quadrant or a tab opens its scenario below
  const tabs = [...root.querySelectorAll('.fsx-tabs [role=tab]')];
  const open = (key, scroll) => {
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.s === key)));
    root.querySelectorAll('.fsx-sc').forEach((a) => { a.hidden = a.id !== `fsx-sc-${key}`; });
    root.querySelectorAll('.fsx-q').forEach((q) => q.classList.toggle('on', q.dataset.s === key));
    if (scroll) root.querySelector('.fsx-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => open(b.dataset.s, false));
    b.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); open(n.dataset.s, false);
    });
  });
  root.querySelectorAll('.fsx-q').forEach((q) => q.addEventListener('click', () => open(q.dataset.s, true)));
  if (tabs[0]) open(tabs[0].dataset.s, false);
  // the cover at the top: a scenario's diamonds show its weight and gist beside them; a click opens it below
  const cov = root.querySelector('.fsx-ind .fsc'); const note = root.querySelector('.fsx-cov-note');
  if (cov && note) {
    const hint = note.textContent; const items = Object.fromEntries([...root.querySelectorAll('.fsx-q')].map((q) => [q.dataset.s, q]));
    const show = (key) => {
      if (key) cov.dataset.on = key; else delete cov.dataset.on;
      const q = items[key];
      note.innerHTML = q ? `<b>${q.querySelector('b').textContent} · ${q.querySelector('em').textContent}</b>${q.querySelector('p')?.textContent || ''}` : hint;
    };
    cov.querySelectorAll('.fsc-q').forEach((g) => {
      g.addEventListener('mouseenter', () => show(g.dataset.s)); g.addEventListener('focus', () => show(g.dataset.s));
      g.addEventListener('mouseleave', () => show(null)); g.addEventListener('blur', () => show(null));
      g.addEventListener('click', () => open(g.dataset.s, true));
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(g.dataset.s, true); } });
    });
  }
  // the chain, the weights bar and the table: one scenario lit everywhere it appears
  const tree = root.querySelector('.fsx-tree');
  const light = (key) => {
    root.querySelectorAll('.ftm-r[data-s], .fsx-wseg[data-s], .fsx-tb [data-s]').forEach((el) => {
      el.classList.toggle('is-lit', !!key && el.dataset.s === key); el.classList.toggle('is-dim', !!key && el.dataset.s !== key);
    });
    if (tree) { if (key) tree.dataset.on = key; else delete tree.dataset.on; } // the tree picks out the whole path
  };
  root.querySelectorAll('.tl-leaf, .ftm-r, .fsx-wseg, .fsx-tb [data-s]').forEach((el) => {
    el.addEventListener('mouseenter', () => light(el.dataset.s));
    el.addEventListener('focus', () => light(el.dataset.s));
    el.addEventListener('mouseleave', () => light(null));
    el.addEventListener('blur', () => light(null));
  });
}

/** A draft preview (?drafts=1) keeps itself across the links between the list and the study. */
function keepDrafts(root) {
  if (!new URLSearchParams(location.search).has('drafts')) return;
  root.querySelectorAll('a[href^="/foresight"]').forEach((a) => { const u = new URL(a.href); u.searchParams.set('drafts', '1'); a.setAttribute('href', u.pathname + u.search); });
}

const EMPTY = '<div class="fsx-empty"><b>The first studies are in preparation.</b><p>They will be published here, each with its drivers, scenarios and signposts.</p></div>';

async function main() {
  const box = document.getElementById('fs-main');
  if (!box) return;
  startPdfLinks();
  let studies = [];
  try { studies = (await (await fetch('/data/foresight.json', { cache: 'no-cache' })).json()).studies || []; } catch { /* none yet */ }
  const q = new URLSearchParams(location.search);
  // each study in the site's language: Ukrainian as written, every other language its English version (as the forecasts)
  const inLang = (s) => (siteLang === 'uk' || !s?.en ? s : { ...s, ...s.en, lang: 'en', en: undefined });
  studies = studies.map(inLang).filter((s) => s && s.id && s.title && (q.has('drafts') || !s.draft))
    .sort((a, b) => String(b.revised || b.published).localeCompare(String(a.revised || a.published)));
  const one = q.get('s') && studies.find((s) => s.id === q.get('s') || (s.aliases || []).includes(q.get('s')));
  if (!one) {
    // the list: each study as one wide card with its cover; the card opens the study
    box.innerHTML = studies.length ? `<div class="fsl">${studies.map(cardHtml).join('')}</div>` : EMPTY;
    keepDrafts(box);
    return;
  }
  document.title = `${one.short || one.title} · ${{ uk: 'Форсайт', fr: 'Prospective' }[siteLang] || 'Foresight'} · Reaction Core`;
  document.body.classList.add('fs-single'); // the list's own label stays off the study
  box.innerHTML = studyHtml(one);
  keepDrafts(box);
  wire(box);
  window.scrollTo(0, 0);
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
if (typeof document !== 'undefined') main();
