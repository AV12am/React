// The owner's pass (src/site/pass.js): the hash is SHA-256 in hex; a wrong key does not pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sha256hex, isPass } from '../../src/site/pass.js';

test('pass: sha256 hex, wrong keys refused', async () => {
  assert.equal(await sha256hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(await isPass(''), false);
  assert.equal(await isPass('guess'), false);
});
