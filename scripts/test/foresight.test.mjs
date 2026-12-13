import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { studyHtml, chainWeights, quadrants, indicatorsHtml } from '../../src/site/foresight-view.js';

const data = JSON.parse(readFileSync(new URL('../../public/data/foresight.json', import.meta.url), 'utf8'));
const uk = data.studies[0];
const en = { ...uk, ...uk.en, lang: 'en', en: undefined };

test('foresight: the chain gives the study’s weights (35 / 20 / 20 / 25), which sum to 100%', () => {
  const w = chainWeights(uk.chain);
  assert.deepEqual(Object.fromEntries(Object.entries(w).map(([k, v]) => [k, Math.round(v * 1000)])), { AW: 352, AP: 198, FD: 198, CN: 252 });
  for (const x of uk.scenarios.items) assert.equal(x.weight, Math.round(w[x.key] * 100), x.key);
  assert.equal(uk.scenarios.items.reduce((a, x) => a + x.weight, 0), 100);
});

test('foresight: the matrix puts each future in its quarter (FD, AW / CN, AP)', () => {
  assert.deepEqual(quadrants(uk.scenarios.items).map((x) => x.key), ['FD', 'AW', 'CN', 'AP']);
});

test('foresight: both versions carry every section, and the same numbers', () => {
  for (const s of [uk, en]) {
    const h = studyHtml(s, Date.parse('2027-01-10T12:00:00Z'));
    for (const id of ['brief', 'bottom-line', 'judgements', 'chain', 'scenarios', 'warning-chain', 'outlook']) assert.match(h, new RegExp(`id="${id}"`), `${s.lang} ${id}`);
    assert.equal((h.match(/class="fsx-sc"/g) || []).length, 4);
    assert.equal((h.match(/class="fsx-chip /g) || []).length, 10);
    assert.match(h, /data-pdf-view/);
  }
  assert.deepEqual(en.scenarios.items.map((x) => x.weight), uk.scenarios.items.map((x) => x.weight));
  assert.notEqual(en.pdf, uk.pdf);
});

test('foresight: the signposts count down to the next checkpoint, then mark it checked', () => {
  assert.match(indicatorsHtml(uk, Date.parse('2028-12-29T12:00:00Z')), /2 дні/);
  assert.match(indicatorsHtml(en, Date.parse('2029-01-05T12:00:00Z')), /is-done/);
});

test('foresight list: one wide card opens the study; its cover has one diamond per per cent', async () => {
  const { cardHtml, coverSvg } = await import('../../src/site/foresight-view.js');
  for (const s of [uk, en]) {
    const h = cardHtml(s);
    assert.match(h, /href="\/foresight\?s=ai-warning-2032"/);
    assert.equal((coverSvg(s).match(/<path d="M[\d.]+ [\d.]+L/g) || []).length, 100);
  }
  assert.match(coverSvg(uk), /ПОСИЛЕНЕ<\/text>.*СПОСТЕРЕЖЕННЯ<\/text>/s);
  assert.match(studyHtml(uk), /class="fsx-back" href="\/foresight"/);
});
