import test from 'node:test';
import assert from 'node:assert/strict';
import { quadrants, matrixHtml, summaryHtml } from '../../src/site/foresight-view.js';
import { niceScale } from '../../src/site/fs-charts.js';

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
