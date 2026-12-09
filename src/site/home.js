// The home page's live parts: the forecast ledger (the open forecasts, nearest check first, then the latest checked,
// from public/data/time.json) and the state of foresight (public/data/foresight.json). Without the data the
// engraved plates that stand in the markup stay.
import { lang as siteLang } from './i18n.js';
import { visibleForecasts, trackRecord } from '../lib/forecasts.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 86400000;
const t = (d) => Date.parse(`${d}T12:00:00Z`);
const localDay = (now) => new Date(now).toLocaleDateString('sv');

const W = {
  uk: { loc: 'uk-UA', left: (n) => `${n} дн.`, today: 'сьогодні', check: 'перевірка', happened: 'сталося', not: 'не сталося', rec: (n, r) => `${n} опубліковано · ${r} перевірено`, fs0: 'Перші дослідження готуються.', fs: (n) => `Опубліковано досліджень: ${n}.` },
  de: { loc: 'de-DE', left: (n) => `${n} T.`, today: 'heute', check: 'Prüfung', happened: 'eingetreten', not: 'nicht eingetreten', rec: (n, r) => `${n} veröffentlicht · ${r} geprüft`, fs0: 'Die ersten Studien sind in Vorbereitung.', fs: (n) => `Veröffentlichte Studien: ${n}.` },
  fr: { loc: 'fr-FR', left: (n) => `${n} j`, today: 'aujourd’hui', check: 'vérification', happened: 'arrivé', not: 'pas arrivé', rec: (n, r) => `${n} publiées · ${r} vérifiées`, fs0: 'Les premières études sont en préparation.', fs: (n) => `Études publiées : ${n}.` },
  en: { loc: 'en-GB', left: (n) => `${n} d`, today: 'today', check: 'check', happened: 'happened', not: 'did not happen', rec: (n, r) => `${n} published · ${r} checked`, fs0: 'The first studies are in preparation.', fs: (n) => `Studies published: ${n}.` },
};
const w = W[siteLang] || W.en;
const pct = (p) => `${(p * 100).toLocaleString(w.loc, { maximumFractionDigits: 0 })}%`;
const day = (d) => new Date(t(d)).toLocaleDateString(w.loc, { day: 'numeric', month: 'short' });

/** The ledger rows: every open one by nearest check, then the latest checked one; at most `max`. */
export function ledgerRows(list, now = Date.now(), max = 6) {
  const open = list.filter((f) => !['happened', 'not'].includes(f.status)).sort((a, b) => t(a.check) - t(b.check));
  const done = list.filter((f) => ['happened', 'not'].includes(f.status)).sort((a, b) => t(b.check) - t(a.check));
  const rows = [...open.slice(0, done.length ? max - 1 : max), ...done.slice(0, 1)];
  return rows.map((f) => ({ f, days: Math.round((t(f.check) - t(localDay(now))) / DAY) }));
}

async function ledger() {
  const box = document.getElementById('ledger-list');
  if (!box) return;
  let all = [];
  try { all = (await (await fetch('/data/time.json', { cache: 'no-cache' })).json()).forecasts || []; } catch { return; }
  const inLang = (f) => (siteLang === 'uk' || !f.en ? f : { ...f, ...f.en, lang: 'en', en: undefined });
  const list = visibleForecasts(all.map(inLang));
  if (!list.length) return;
  const rec = trackRecord(list);
  const recBox = document.getElementById('ledger-rec');
  if (recBox) recBox.textContent = w.rec(list.length, rec.resolved);
  box.innerHTML = `<ol class="ledger-l">${ledgerRows(list).map(({ f, days }) => {
    const done = f.status === 'happened' || f.status === 'not';
    const when = done ? `<span class="lg-s lg-s--${f.status}">${f.status === 'happened' ? w.happened : w.not}</span>`
      : `<span class="lg-d">${w.check} · ${day(f.check)}</span><span class="lg-left">${days <= 0 ? w.today : w.left(days)}</span>`;
    return `<li${done ? ' class="is-done"' : ''}><a href="/forecasts?f=${encodeURIComponent(f.id)}" lang="${esc(f.lang || 'en')}">
<span class="lg-p">${pct(f.p)}</span><span class="lg-q"><b>${esc(f.short || f.question)}</b><span>${esc(f.question)}</span></span><span class="lg-w">${when}</span>
<span class="lg-bar" aria-hidden="true"><i style="width:${(f.p * 100).toFixed(1)}%"></i></span></a></li>`;
  }).join('')}</ol>`;
}

async function foresight() {
  const box = document.getElementById('fs-status');
  if (!box) return;
  let n = 0;
  try { n = ((await (await fetch('/data/foresight.json', { cache: 'no-cache' })).json()).studies || []).length; } catch { /* none */ }
  box.textContent = n ? w.fs(n) : w.fs0;
}

if (typeof document !== 'undefined') { ledger(); foresight(); }
