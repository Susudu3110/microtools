import test from 'node:test';
import assert from 'node:assert/strict';
import { planRows, buildFilter, buildArgs } from '../src/tools/contactsheet.js';

test('planRows computes grid rows and respects max', () => {
  assert.equal(planRows(60, 2, 4), 8); // 30 frames → ceil(30/4)=8
  assert.equal(planRows(10, 2, 4), 2);
  assert.equal(planRows(600, 2, 4), 12); // capped
  assert.equal(planRows(1, 2, 4), 1);
});

test('buildFilter builds fps/scale/tile chain', () => {
  const f = buildFilter({ every: 2, cols: 4, rows: 8, width: 320 });
  assert.equal(f, 'fps=1/2,scale=320:-2,tile=4x8:padding=4:margin=4');
});

test('buildFilter can burn timestamps with a font', () => {
  const f = buildFilter({ every: 1, cols: 3, rows: 2, width: 200, timestamps: true, font: '/fonts/a.ttf' });
  assert.match(f, /fps=1\/1/);
  assert.match(f, /drawtext=fontfile='\/fonts\/a\.ttf':text='%\{pts\\:hms\}'/);
  assert.match(f, /tile=3x2/);
});

test('buildArgs places output last and uses one frame', () => {
  const args = buildArgs({ input: 'in.mp4', out: 'out.jpg', every: 2, cols: 4, rows: 8, width: 320 });
  assert.equal(args[args.length - 1], 'out.jpg');
  assert.ok(args.includes('-frames:v'));
  assert.equal(args[args.indexOf('-frames:v') + 1], '1');
  assert.equal(args[args.indexOf('-i') + 1], 'in.mp4');
});
