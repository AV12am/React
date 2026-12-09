// SCREENPLAY's daily data: the market answers parsed (api/screenplay.js) and laid onto the model
// (src/site/screenplay-live.js) so the model's chance of an event by each quarter follows the market's curve.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byDate, curveOf, frenchCamps } from '../../api/screenplay.js';
import { hazards, cumAt, applyLive, setTransition } from '../../src/site/screenplay-live.js';

test('screenplay api: dates, curves and French camps from Polymarket answers', () => {
  assert.equal(byDate('Russia x Ukraine ceasefire agreement by March 31, 2027?'), '2027-03-31');
  assert.equal(byDate('Will North Korea invade South Korea before 2027?'), '2026-12-31');
  const ev = { markets: [
    { question: 'Putin out as President of Russia by June 30, 2027?', outcomePrices: '["0.085","0.915"]' },
    { question: 'Putin out as President of Russia by December 31, 2026?', outcomePrices: '["0.0095","0.9905"]' },
    { question: 'Putin out as President of Russia by March 31, 2027?', outcomePrices: '["0.045","0.955"]', closed: true },
  ] };
  assert.deepEqual(curveOf(ev), [{ d: '2026-12-31', p: 0.0095 }, { d: '2027-06-30', p: 0.085 }]);
  const fr = frenchCamps({ markets: [
    { question: 'Will Marine Le Pen win the 2027 French presidential election?', outcomePrices: '["0.38","0.62"]' },
    { question: 'Will David Lisnard win the 2027 French presidential election?', outcomePrices: '["0.40","0.60"]' },
    { question: 'Will Jean-Luc Mélenchon win the 2027 French presidential election?', outcomePrices: '["0.12","0.88"]' },
    { question: 'Will Jordan Bardella win the 2027 French presidential election?', outcomePrices: '["0.10","0.90"]' },
  ] });
  assert.deepEqual(fr.camps.map((x) => +x.toFixed(2)), [0.4, 0.12, 0.48]);
  assert.equal(fr.lead[0][0], 'David Lisnard');
});

test('screenplay live: hazards reproduce the curve, the model takes them', () => {
  const ua = [{ d: '2026-12-31', p: 0.055 }, { d: '2027-03-31', p: 0.205 }, { d: '2027-06-30', p: 0.515 }, { d: '2027-09-30', p: 0.625 }, { d: '2027-12-31', p: 0.64 }];
  const h = hazards(ua);
  let alive = 1; const cum = h.map((x) => { alive *= 1 - x; return 1 - alive; });
  cum.forEach((c, k) => assert.ok(Math.abs(c - ua[k].p) < 1e-9));
  assert.equal(cumAt([{ d: '2026-12-31', p: 0.1 }, { d: '2027-06-30', p: 0.3 }], '2027-12-31'), null);
  // a market that stops halfway: the later steps keep the model's shape, scaled
  const item = { T: { '0>1': [0.02, 0.25, 0.33, 0.2, 0.2] } };
  setTransition(item, '0>1', [0.01, 0.08, null, null, null]);
  assert.deepEqual(item.T['0>1'].slice(0, 2), [0.01, 0.08]);
  assert.ok(item.T['0>1'][2] < 0.33 && item.T['0>1'][2] > 0);
  // the whole snapshot onto a model; what the market does not cover stays as it was
  const ALLC = [{ id: 'ua', s: 'pmA', T: { '2>1': [0.1, 0.18, 0.4, 0.15, 0.15], '1>2': 0.12 } }, { id: 'btc', s: 'rx', s0: 1, T: {} },
    { id: 'use', s: 'kRec', T: { '1>2': 0.08 } }, { id: 'fr', s: 'kFR', s0: { 0: 0.43, 1: 0.12, 2: 0.45 } }, { id: 'tw', s: 'tw', T: { '1>2': 0.045 } }];
  const SRC = { pmA: 'old' };
  const done = applyLive(ALLC, SRC, { at: '2026-12-10T06:00:00Z', ua, btc: 70500, rec: { d: '2027-12-31', p: 0.325 }, fr: { camps: [0.4, 0.15, 0.45], lead: [['Lisnard', 0.4]] } });
  assert.deepEqual(done, ['ua', 'use', 'fr', 'btc']);
  assert.equal(ALLC[0].T['1>2'], 0.12);
  assert.equal(ALLC[1].s0, 2);
  assert.ok(ALLC[2].T['1>2'] > 0.08);
  assert.equal(ALLC[4].T['1>2'], 0.045);
  assert.match(SRC[ALLC[0].s], /10\.12\.2026/);
  assert.deepEqual(applyLive(ALLC, SRC, null), []);
});
