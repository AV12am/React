// SCREENPLAY in English: whole pieces only, longest first, decimal commas to points; Ukrainian left alone when
// nothing matches; the dictionary covers every piece the space can show.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeTranslator } from '../../src/site/screenplay-i18n.js';

const EN = JSON.parse(readFileSync(new URL('../../src/i18n/screenplay-en.json', import.meta.url)));
const ALL = JSON.parse(readFileSync(new URL('../../src/i18n/screenplay-strings.json', import.meta.url)));

test('screenplay i18n: pieces, longest first, whole words', () => {
  const tr = makeTranslator({ 'Мир': 'Peace', 'Мирна угода': 'Peace deal', 'кв.': 'Q', 'I кв.': 'Q1' });
  assert.equal(tr('Мирна угода'), 'Peace deal');
  assert.equal(tr('Мир'), 'Peace');
  assert.equal(tr('Мирний процес'), 'Мирний процес'); // not inside a longer word
  assert.equal(tr('I кв. 2027: Мир — 12,5%'), 'Q1 2027: Peace — 12.5%');
  assert.equal(tr('plain text, 1,5'), 'plain text, 1,5'); // nothing Ukrainian: untouched
});

test('screenplay i18n: the dictionary covers what the space shows', () => {
  const missing = ALL.filter((s) => !(s in EN));
  assert.deepEqual(missing, []);
  const tr = makeTranslator(EN);
  assert.equal(tr('Війна Росії проти України · I кв. 2027: Перемир\'я'), 'Russia\'s war against Ukraine · Q1 2027: Ceasefire');
  assert.equal(tr('Простір сценаріїв'), 'Scenario Space');
  // pieces that start or end with a sign sit against numbers and names
  assert.equal(tr("Polymarket «Russia x Ukraine ceasefire agreement by…», знімок 09.12.2026: перехід до перемир'я калібровано на ринок поквартально"), 'Polymarket «Russia x Ukraine ceasefire agreement by…», snapshot 09.12.2026: the move to a ceasefire is calibrated on the market quarter by quarter');
  assert.equal(tr('від вашої позиції; після «Foreign investment returns»'), 'from your position; after «Foreign investment returns»');
});
