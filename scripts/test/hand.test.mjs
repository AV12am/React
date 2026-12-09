// The plates by hand (src/site/hand.js): a stroke and a ring are the same on every visit, stay close to the line or
// circle they stand for, and are not perfectly straight or closed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng, strokeD, circleD } from '../../src/site/hand.js';

const nums = (d) => d.match(/-?\d+(\.\d+)?/g).map(Number);

test('hand: a stroke is repeatable, near its line, with a bow', () => {
  const a = strokeD(10, 20, 110, 20, rng(7)); const b = strokeD(10, 20, 110, 20, rng(7));
  assert.equal(a, b);
  const [x1, y1, cx, cy, x2, y2] = nums(a);
  assert.ok(Math.abs(x1 - 10) < 1.5 && Math.abs(x2 - 110) < 1.5);
  assert.ok(Math.abs(y1 - 20) < 0.5 && Math.abs(y2 - 20) < 0.5);
  assert.ok(Math.abs(cy - 20) <= 3.1 && cx > 10 && cx < 110);
  let bowed = 0; for (let s = 1; s < 30; s++) if (Math.abs(nums(strokeD(0, 0, 100, 0, rng(s)))[3]) > 0.05) bowed++;
  assert.ok(bowed > 20, 'most strokes bow a little');
});

test('hand: a ring stays round and does not close exactly', () => {
  const d = circleD(50, 50, 20, rng(3));
  assert.equal(d, circleD(50, 50, 20, rng(3)));
  const v = nums(d); const pts = [];
  for (let i = 0; i < v.length; i += 2) pts.push([v[i], v[i + 1]]);
  for (const [x, y] of pts) assert.ok(Math.abs(Math.hypot(x - 50, y - 50) - 20) < 2.5);
  const [sx, sy] = pts[0]; const [ex, ey] = pts[pts.length - 1];
  assert.ok(Math.hypot(ex - sx, ey - sy) > 0.5, 'the end overshoots the start');
});
