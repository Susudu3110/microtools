import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { outputPathFor, buildStripArgs } from '../src/tools/stripmeta.js';

test('outputPathFor chooses clean filename, out dir, or explicit out', () => {
  assert.equal(outputPathFor('/a/b/photo.jpg', {}), path.join('/a/b', 'photo.clean.jpg'));
  assert.equal(outputPathFor('clip.mp4', { outDir: 'out' }), path.join('out', 'clip.mp4'));
  assert.equal(outputPathFor('clip.mp4', { out: 'x.mp4' }), 'x.mp4');
});

test('buildStripArgs remuxes video without re-encoding', () => {
  const args = buildStripArgs('in.mp4', 'out.mp4');
  assert.equal(args[args.indexOf('-i') + 1], 'in.mp4');
  assert.deepEqual(args.slice(args.indexOf('-map_metadata'), args.indexOf('-map_metadata') + 2), ['-map_metadata', '-1']);
  assert.equal(args[args.indexOf('-c') + 1], 'copy');
  assert.equal(args[args.length - 1], 'out.mp4');
});

test('buildStripArgs re-encodes images and rejects unknown types', () => {
  const jpg = buildStripArgs('a.jpg', 'b.jpg');
  assert.ok(jpg.includes('-q:v'));
  assert.ok(!jpg.includes('copy'));
  const png = buildStripArgs('a.png', 'b.png');
  assert.ok(png.includes('-frames:v'));
  assert.throws(() => buildStripArgs('a.exe', 'b.exe'));
});
