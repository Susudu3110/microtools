import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRatio, parseSize, computeFilter, buildCropfitArgs } from '../src/tools/cropfit.js';

test('parseRatio and parseSize', () => {
  assert.deepEqual(parseRatio('9:16'), { w: 9, h: 16 });
  assert.deepEqual(parseRatio('1x1'), { w: 1, h: 1 });
  assert.deepEqual(parseSize('1080x1920'), { w: 1080, h: 1920 });
  assert.throws(() => parseRatio('wide'));
  assert.throws(() => parseSize('1080'));
});

test('cover crop: landscape to 9:16', () => {
  const f = computeFilter({ iw: 1920, ih: 1080, ratioW: 9, ratioH: 16, width: 1080 });
  assert.equal(f, 'crop=608:1080:656:0,scale=1080:1920:flags=lanczos');
});

test('cover crop: portrait to 16:9 with focus at top', () => {
  const f = computeFilter({ iw: 1080, ih: 1920, ratioW: 16, ratioH: 9, width: 1280, focusY: 0 });
  assert.equal(f, 'crop=1080:608:0:0,scale=1280:720:flags=lanczos');
});

test('cover crop honors focus and skips scaling when width=0', () => {
  const left = computeFilter({ iw: 1920, ih: 1080, ratioW: 9, ratioH: 16, width: 0, focusX: 0 });
  assert.equal(left, 'crop=608:1080:0:0');
  const right = computeFilter({ iw: 1920, ih: 1080, ratioW: 9, ratioH: 16, width: 0, focusX: 1 });
  assert.equal(right, 'crop=608:1080:1312:0');
});

test('contain pads to canvas', () => {
  const f = computeFilter({ iw: 1920, ih: 1080, ratioW: 9, ratioH: 16, mode: 'contain', canvas: { w: 1080, h: 1920 } });
  assert.match(f, /scale=1080:1920:force_original_aspect_ratio=decrease/);
  assert.match(f, /pad=1080:1920:\(ow-iw\)\/2:\(oh-ih\)\/2:color=black/);
  assert.throws(() => computeFilter({ iw: 1, ih: 1, ratioW: 1, ratioH: 1, mode: 'stretch' }));
});

test('buildCropfitArgs sets image/video output flags', () => {
  const img = buildCropfitArgs({ input: 'a.png', out: 'b.jpg', filter: 'crop=1:1:0:0' });
  assert.ok(img.includes('-q:v'));
  const vid = buildCropfitArgs({ input: 'a.mp4', out: 'b.mp4', filter: 'crop=1:1:0:0' });
  assert.equal(vid[vid.indexOf('-c:v') + 1], 'libx264');
  assert.equal(vid[vid.indexOf('-c:a') + 1], 'copy');
  assert.equal(vid[vid.length - 1], 'b.mp4');
});
