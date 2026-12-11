// SCREENPLAY's daily data (api/screenplay.js) laid onto the scenario model before it is drawn. The model's own values
// stay wherever no market speaks; where one does, the quarter-by-quarter transition into the event is set so that the
// model's chance of it by each quarter's end follows the market's term structure:
//   hazard of a quarter = 1 − (1 − P(by its end)) / (1 − P(by the previous end)).
// Ukraine (a ceasefire agreement), Russia (Putin leaving office), Korea (an invasion), OpenAI (an IPO), the US economy
// (a recession by the end of 2027, as a change of the per-quarter rate), France (the camps' chances) and bitcoin
// (the price band it starts in). Each source line and note says the date of the snapshot.

/** The ends of the model's five steps: December 2026, then the four quarters of 2027. */
export const STEP_ENDS = ['2026-12-31', '2027-03-31', '2027-06-30', '2027-09-30', '2027-12-31'];
const DAY = 86400000;
const t = (d) => Date.parse(`${d}T12:00:00Z`);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const dmy = (iso) => { const d = new Date(iso); return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`; };
const pc = (p) => `${Math.round(p * 100)}%`;

/** The market's chance by `date`, from its curve: exact, or between two points (linear in time); null past its end. */
export function cumAt(curve, date) {
  if (!curve?.length) return null;
  const x = t(date);
  const at = curve.find((c) => c.d === date); if (at) return at.p;
  let lo = null; let hi = null;
  for (const c of curve) { if (t(c.d) < x) lo = c; else if (!hi) hi = c; }
  if (!hi) return null;
  if (!lo) return hi.p * clamp((x - (t(STEP_ENDS[0]) - 31 * DAY)) / (t(hi.d) - (t(STEP_ENDS[0]) - 31 * DAY)), 0, 1);
  return lo.p + (hi.p - lo.p) * (x - t(lo.d)) / (t(hi.d) - t(lo.d));
}

/** Per-step hazards from a cumulative curve (null where the market does not reach). */
export function hazards(curve, asOf = '') {
  let prev = 0;
  return STEP_ENDS.map((d) => {
    if (asOf && d < asOf) return null; // a step already over: its market is closed, nothing to calibrate on
    const p = cumAt(curve, d); if (p == null) return null;
    const h = prev >= 1 ? 0 : 1 - (1 - p) / (1 - prev); prev = Math.max(prev, p);
    return clamp(h, 0, 0.95);
  });
}

/** Sets an item's transition `key` from hazards; steps the market does not reach keep the model's own value,
 * scaled by how the market's level compares with the model's over the steps it does reach. */
export function setTransition(item, key, hs) {
  if (!item?.T || !hs?.some((h) => h != null)) return false;
  const old = item.T[key];
  const base = Array.isArray(old) ? [...old] : Array(5).fill(old ?? 0).map((v, k) => (k === 0 ? v * 0.27 : v));
  const known = hs.map((h, k) => (h == null ? null : [h, base[k]])).filter(Boolean);
  const mOld = known.reduce((a, [, b]) => a + b, 0); const mNew = known.reduce((a, [h]) => a + h, 0);
  const r = mOld > 0 ? clamp(mNew / mOld, 0.25, 4) : 1;
  item.T[key] = base.map((v, k) => (hs[k] != null ? +hs[k].toFixed(4) : +clamp(v * r, 0, 0.95).toFixed(4)));
  return true;
}

const curveNote = (curve) => curve.filter((c) => STEP_ENDS.includes(c.d) || c === curve[curve.length - 1])
  .map((c) => `до ${dmy(`${c.d}T12:00:00Z`)} — ${pc(c.p)}`).join(', ');

/** Lays the day's data onto the model (ALLC, SRC are the model's own objects; mutated in place). Returns what changed. */
export function applyLive(ALLC, SRC, live) {
  if (!live || !Array.isArray(ALLC)) return [];
  const by = (id) => ALLC.find((c) => c.id === id);
  const day = live.at ? dmy(live.at) : '';
  const asOf = live.at ? String(live.at).slice(0, 10) : '';
  const done = [];
  const src = (item, text) => { if (item && SRC) { const key = `live_${item.id}`; SRC[key] = text; item.s = key; } };

  const ua = by('ua');
  if (ua && live.ua?.length && setTransition(ua, '2>1', hazards(live.ua, asOf))) {
    ua.n = `Ринок рахує, чи буде укладено угоду про перемир'я до дати: ${curveNote(live.ua)}. Точка показує, чи перемир'я діє в цьому кварталі, з урахуванням можливого зриву.`;
    src(ua, `Polymarket «Russia x Ukraine ceasefire agreement by…», знімок ${day}: перехід до перемир'я калібровано на ринок поквартально`);
    done.push('ua');
  }
  const ru = by('ru');
  if (ru && live.ru?.length && setTransition(ru, '0>2', hazards(live.ru, asOf))) {
    ru.n = `Ринок на відхід Путіна з посади: ${curveNote(live.ru)}.`;
    src(ru, `Polymarket «Putin out as President of Russia by…?», знімок ${day}`);
    done.push('ru');
  }
  const kr = by('kr');
  if (kr && live.kr?.length && setTransition(kr, '1>3', hazards(live.kr, asOf))) {
    src(kr, `Polymarket «Will North Korea invade South Korea before 2027?», знімок ${day}: ${pc(live.kr[live.kr.length - 1].p)}`);
    done.push('kr');
  }
  const ipo = by('oipo');
  if (ipo && live.ipo?.length && setTransition(ipo, '0>1', hazards(live.ipo, asOf))) {
    ipo.n = `Ринок на IPO OpenAI: ${curveNote(live.ipo)}. Оголошення передує самому IPO на кілька тижнів.`;
    src(ipo, `Polymarket «OpenAI IPO by…?» і «Will OpenAI not IPO by December 31, 2027?», знімок ${day}`);
    done.push('oipo');
  }
  const use = by('use');
  if (use && live.rec?.p != null && use.T) {
    // the model's rate was set for use.base (24%, Kalshi, 5.12.2026, unless the model says otherwise); the
    // per-quarter rate into recession moves with the market
    const base = clamp(use.base ?? 0.24, 0.01, 0.95);
    const f = Math.log(1 - clamp(live.rec.p, 0.01, 0.95)) / Math.log(1 - base);
    if (typeof use.T['1>2'] === 'number') use.T['1>2'] = +clamp(use.T['1>2'] * f, 0.005, 0.6).toFixed(4);
    use.n = `Ринок дає ${pc(live.rec.p)} на рецесію в США до кінця 2027 року.`;
    src(use, `Polymarket «US recession by end of 2027?», знімок ${day}`);
    done.push('use');
  }
  const fr = by('fr');
  if (fr && live.fr?.camps) {
    fr.s0 = { 0: +live.fr.camps[0].toFixed(3), 1: +live.fr.camps[1].toFixed(3), 2: +live.fr.camps[2].toFixed(3) };
    fr.n = `Перший тур — 18.04.2027. Ринок (${day}): ${live.fr.lead.map(([w, p]) => `${w} ${pc(p)}`).join(', ')}.`;
    src(fr, `Polymarket «Next French Presidential Election», знімок ${day}: шанси кандидатів, згруповані за таборами`);
    done.push('fr');
  }
  const btc = by('btc');
  if (btc && live.btc > 0) {
    btc.s0 = live.btc < 40000 ? 0 : live.btc <= 60000 ? 1 : 2;
    btc.n = `Зараз ≈$${(live.btc / 1000).toFixed(1).replace('.', ',')} тис. (Coinbase, ${day}).`;
    src(btc, `Coinbase, ціна BTC на ${day}; переходи — модель волатильності Reaction`);
    done.push('btc');
  }
  return done;
}
