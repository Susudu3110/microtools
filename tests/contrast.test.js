import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseColor, toHex, relativeLuminance, contrastRatio, rate, suggest,
} from '../src/tools/contrast.js';

test('parseColor supports hex3, hex6, hex8 and rgb()', () => {
  assert.deepEqual(parseColor('#abc'), { r: 170, g: 187, b: 204 });
  assert.deepEqual(parseColor('#112233'), { r: 17, g: 34, b: 51 });
  assert.deepEqual(parseColor('#112233ff'), { r: 17, g: 34, b: 51 });
  assert.deepEqual(parseColor('rgb(10, 20, 30)'), { r: 10, g: 20, b: 30 });
  assert.equal(toHex({ r: 255, g: 0, b: 128 }), '#ff0080');
  assert.throws(() => parseColor('not-a-color'));
});

test('WCAG contrast ratios', () => {
  assert.equal(+contrastRatio('#000', '#fff').toFixed(2), 21);
  assert.equal(+contrastRatio('#fff', '#fff').toFixed(2), 1);
  assert.equal(toHex(parseColor('#777')), '#777777');
  const lum = relativeLuminance({ r: 255, g: 255, b: 255 });
  assert.equal(+lum.toFixed(4), 1);
});

test('rate reports AA/AAA pass flags', () => {
  const high = rate(21);
  assert.deepEqual(high, { ratio: 21, normalAA: true, normalAAA: true, largeAA: true, largeAAA: true, uiAA: true });
  const low = rate(2.5);
  assert.equal(low.normalAA, false);
  assert.equal(low.largeAA, false);
  const mid = rate(4.6);
  assert.equal(mid.normalAA, true);
  assert.equal(mid.normalAAA, false);
});

test('suggest finds the nearest passing shade', () => {
  const s = suggest('#777777', '#ffffff', 4.5);
  assert.ok(s);
  assert.ok(contrastRatio(s.color, '#ffffff') >= 4.5);
  assert.match(s.color, /^#[0-9a-f]{6}$/);
  // already passing → unchanged
  const ok = suggest('#000000', '#ffffff', 4.5);
  assert.equal(ok.color, '#000000');
});
