// Vercel Function: the day's market data for SCREENPLAY (/screenplay, src/site/screenplay-live.js).
//
// GET /api/screenplay?d=<YYYY-MM-DD>
//   The prices the scenario space is calibrated on, fetched from public APIs that need no key:
//   Polymarket (term structures: a ceasefire agreement, Putin out of office, North Korea invading the South, an OpenAI
//   IPO; a US recession by the end of 2027; the French presidential election) and Coinbase (the bitcoin price).
//   The page asks with the day's date, and the answer is cached at the edge for the day: the first visitor of a day
//   refreshes it, everyone after gets the same snapshot — the data update once a day. A source that fails is left out
//   (null) and the model keeps its own values for it.
import { json } from './_core.js';

const PM = 'https://gamma-api.polymarket.com';
const UA = { 'User-Agent': 'ReactionCore/1.0 (+https://reactioncore.uk)', Accept: 'application/json' };
const get = async (url) => {
  // under the page's 6 s wait (src/site/screenplay.js), so a slow source is dropped here, not the whole answer there
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(4500) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};
const MONTHS = 'January February March April May June July August September October November December'.split(' ');

/** The date a «… by <Month D, YYYY>?» market resolves on, as YYYY-MM-DD (pure — tested). */
export function byDate(question = '', endDate = '') {
  const m = /by (January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}),? (\d{4})/.exec(question);
  if (m) return `${m[3]}-${String(MONTHS.indexOf(m[1]) + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  if (/before (\d{4})/.test(question)) return `${+/before (\d{4})/.exec(question)[1] - 1}-12-31`;
  return endDate ? endDate.slice(0, 10) : null;
}
const yes = (m) => { try { const p = +JSON.parse(m.outcomePrices || '[]')[0]; return Number.isFinite(p) ? p : null; } catch { return null; } };

/** An event's open markets as a cumulative curve: [{d, p}], earliest first (pure — tested). */
export function curveOf(ev, keep = () => true) {
  return (ev?.markets || []).filter((m) => !m.closed && keep(m)).map((m) => ({ d: byDate(m.question, m.endDate), p: yes(m) }))
    .filter((x) => x.d && x.p != null).sort((a, b) => a.d.localeCompare(b.d));
}

// The French presidential election, by camp, as the model's states have them
const FAR_RIGHT = /Le Pen|Bardella|Zemmour|Maréchal|Marechal|Dupont-Aignan|Ciotti|Knafo/i;
const LEFT = /Mélenchon|Melenchon|Hollande|Glucksmann|Ruffin|Tondelier|Roussel|Faure|Autain|Hidalgo|Castets|Cazeneuve|Bompard|Panot/i;
/** Camp shares [centre/centre-right, left, far right] and the leaders, from the winner markets (pure — tested). */
export function frenchCamps(ev) {
  const rows = (ev?.markets || []).filter((m) => !m.closed).map((m) => ({ who: (/Will (.+?) win/.exec(m.question || '') || [])[1], p: yes(m) })).filter((x) => x.who && x.p != null);
  const camps = [0, 0, 0];
  for (const { who, p } of rows) camps[FAR_RIGHT.test(who) ? 2 : LEFT.test(who) ? 1 : 0] += p;
  const sum = camps.reduce((a, b) => a + b, 0);
  if (!sum) return null;
  return { camps: camps.map((x) => x / sum), lead: rows.sort((a, b) => b.p - a.p).slice(0, 3).map((x) => [x.who, x.p]) };
}

const event = async (slug) => (await get(`${PM}/events?slug=${encodeURIComponent(slug)}`))[0];
const market = async (slug) => (await get(`${PM}/markets?slug=${encodeURIComponent(slug)}`))[0];
const safe = (p) => p.catch(() => null);

export async function GET() {
  const [ua, ru, kr, ipo, ipoNot, rec, fr, btc] = await Promise.all([
    safe(event('russia-x-ukraine-ceasefire-agreement-by').then((e) => curveOf(e))),
    safe(event('putin-out-before-2027').then((e) => curveOf(e))),
    safe(event('will-north-korea-invade-south-korea-before-2027').then((e) => curveOf(e))),
    safe(event('openai-ipo-by').then((e) => curveOf(e))),
    safe(market('will-openai-not-ipo-by-december-31-2027-266').then((m) => (yes(m) == null ? null : { d: '2027-12-31', p: 1 - yes(m) }))),
    safe(event('us-recession-by-end-of-2027-20260807185409760').then((e) => curveOf(e))),
    safe(event('next-french-presidential-election').then(frenchCamps)),
    safe(get('https://api.coinbase.com/v2/prices/BTC-USD/spot').then((r) => +r.data.amount || null)),
  ]);
  const body = {
    at: new Date().toISOString(),
    ua, ru, kr,
    ipo: ipo && ipoNot ? [...ipo.filter((x) => x.d < ipoNot.d), ipoNot] : ipo,
    rec: rec?.length ? rec[rec.length - 1] : null,
    fr, btc,
  };
  const res = json(200, body);
  // one snapshot a day: the page asks with the date, the edge keeps the answer for the day — but an answer with a
  // source missing (down or slow at that moment) is kept only for ten minutes, so the day is not stuck without it
  const whole = [ua, ru, kr, ipo, rec, fr, btc].every((x) => x != null);
  res.headers.set('Cache-Control', whole ? 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600' : 'public, max-age=600, s-maxage=600');
  return res;
}
