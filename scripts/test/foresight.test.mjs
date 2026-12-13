import test from 'node:test';
import assert from 'node:assert/strict';
import { quadrants, matrixHtml, summaryHtml } from '../../src/site/foresight-view.js';
import { niceScale, updateChain } from '../../src/site/fs-charts.js';

const sc = (name, axes) => ({ name, axes, summary: `${name}.` });
const study = {
  id: 's1', title: 'T', lang: 'uk', published: '2026-12-13', horizon: '2030',
  axes: [{ name: 'X', low: 'x−', high: 'x+' }, { name: 'Y', low: 'y−', high: 'y+' }],
  scenarios: [sc('A', ['high', 'high']), sc('B', ['high', 'low']), sc('C', ['low', 'high']), sc('D', ['low', 'low'])],
};

test('foresight: each scenario sits in the quadrant its axes name, the rest fill in order', () => {
  assert.deepEqual(quadrants(study), [2, 0, 3, 1]); // top-left C (x−,y+), top-right A, bottom-left D, bottom-right B
  assert.deepEqual(quadrants({ scenarios: [sc('A'), sc('B'), sc('C'), sc('D')] }), [0, 1, 2, 3]);
  assert.deepEqual(quadrants({ scenarios: [sc('A'), sc('B', ['low', 'high']), sc('C'), sc('D')] }), [1, 0, 2, 3]);
});

test('foresight: the matrix needs two axes and four futures; the summary links to the full study', () => {
  assert.equal(matrixHtml({ ...study, axes: [] }), '');
  assert.match(matrixHtml(study), /fs-q4/);
  const h = summaryHtml({ ...study, pdf: '/f/s1.pdf', summary: '<b>' });
  assert.match(h, /href="\/foresight\?s=s1"/);
  assert.match(h, /data-pdf-view/);
  assert.match(h, /&lt;b&gt;/);
});

test('charts: a clean axis', () => {
  assert.deepEqual(niceScale(0, 57), { lo: 0, hi: 60, step: 20 });
  assert.deepEqual(niceScale(0, 28), { lo: 0, hi: 30, step: 10 });
});

test('foresight: the update rule reproduces the study’s own example (S1, S2 seen; S4 not → A 0.88)', () => {
  const sps = [
    { id: 'S1', moves: ['A'], dir: 1, k: 2 }, { id: 'S2', moves: ['A'], dir: 1, k: 2 }, { id: 'S4', moves: ['A'], dir: -1, k: 3 },
    { id: 'S7', moves: ['B1'], dir: -1, k: 3 }, { id: 'S8', moves: ['B?'], dir: -1, k: 3 },
  ];
  const sc = [{ w: ['A', 'B1'] }, { w: ['A', '-B1'] }, { w: ['-A', 'B2'] }, { w: ['-A', '-B2'] }];
  const P = { A: 0.55, B1: 0.64, B2: 0.44 };
  const base = updateChain(P, sps, {}, sc);
  assert.deepEqual(base.weights.map((w) => Math.round(w * 1000)), [352, 198, 198, 252]);
  const ex = updateChain(P, sps, { S1: 1, S2: 1, S4: -1 }, sc);
  assert.equal(Math.round(ex.A * 100), 88);
  assert.deepEqual(ex.weights.map((w) => Math.round(w * 100)), [56, 32, 5, 7]);
  // S8 lowers B1 when capability is expert-level, B2 when it is limited
  assert.ok(updateChain(P, sps, { S1: 1, S8: 1 }, sc).B1 < 0.64);
  assert.ok(Math.abs(updateChain(P, sps, { S4: 1, S8: 1 }, sc).B2 - 0.44) > 0.1);
  assert.equal(updateChain(P, sps, { S4: 1, S8: 1 }, sc).B1, 0.64);
});
