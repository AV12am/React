// The SCREENPLAY page (/screenplay): after sign-in (src/site/auth.js), the scenario space (screenplay-space.js),
// calibrated on the day's market data (api/screenplay.js; one snapshot a day, cached at the edge). Without the
// data — the source down, or slow — the model runs on its own values and says so.
import './site.css';
import './area.css';
import './screenplay.css';
import './chrome.js';
import { guard } from './auth.js';
import { dmy } from './screenplay-live.js';
import { lang } from './i18n.js';
import { makeTranslator, translateLive } from './screenplay-i18n.js';

async function todaysData() {
  try {
    const day = new Date().toISOString().slice(0, 10);
    const r = await fetch(`/api/screenplay?d=${day}`, { signal: AbortSignal.timeout(6000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

guard(document.getElementById('gate'), 'SCREENPLAY', async () => {
  const sp = document.getElementById('sp');
  // every language but Ukrainian: the space in English (its own name stays «Простір сценаріїв» in Ukrainian)
  if (lang !== 'uk') {
    const en = (await import('../i18n/screenplay-en.json')).default;
    translateLive(sp, makeTranslator(en));
    sp.lang = 'en';
  }
  sp.hidden = false;
  const [{ startScreenplay }, live] = await Promise.all([import('./screenplay-space.js'), todaysData()]);
  startScreenplay(live);
  const sub = document.getElementById('spsub');
  if (sub) {
    const n = live ? ['ua', 'ru', 'kr', 'ipo', 'rec', 'fr', 'btc'].filter((k) => live[k] != null).length : 0;
    sub.insertAdjacentHTML('beforeend', n
      ? `<span class="sp-live"> Ринкові дані оновлено ${dmy(live.at)} (Polymarket, Coinbase) — оновлюються щодня.</span>`
      : '<span class="sp-live"> Ринкові дані сьогодні недоступні — модель на базових значеннях.</span>');
  }
});
