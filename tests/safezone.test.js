import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, makeSpec, buildSvg } from '../src/tools/safezone.js';

test('makeSpec applies presets and overrides', () => {
  const s = makeSpec('shorts');
  assert.equal(s.width, 1080);
  assert.equal(s.height, 1920);
  assert.equal(s.top, 120);
  assert.equal(s.bottom, 320);
  assert.equal(s.right, 150);
  const custom = makeSpec('tiktok', { size: { w: 720, h: 1280 }, bottom: 300 });
  assert.equal(custom.width, 720);
  assert.equal(custom.height, 1280);
  assert.equal(custom.bottom, 300);
  assert.equal(custom.top, PRESETS.tiktok.top);
  assert.throws(() => makeSpec('myspace'));
  assert.throws(() => makeSpec('shorts', { right: 2000 }));
});

test('buildSvg draws safe rectangle and UI zones', () => {
  const svg = buildSvg(makeSpec('shorts'), { presetName: 'shorts' });
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1080" height="1920"/);
  assert.match(svg, /<rect x="0" y="120" width="930" height="1480" fill="none" stroke="#22c55e"/);
  assert.match(svg, /SAFE AREA 930×1480/);
  assert.match(svg, /SHORTS safe zone — 1080×1920/);
  assert.match(svg, /TOP UI/);
  assert.match(svg, /BOTTOM UI/);
  assert.match(svg, /RIGHT UI/);
});
