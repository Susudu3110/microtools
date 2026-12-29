import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSilences, buildDetectArgs, silenceremoveFilter } from '../src/tools/deadair.js';

test('parseSilences pairs start/end events', () => {
  const stderr = `
[silencedetect @ 0x1] silence_start: 1.2
[silencedetect @ 0x1] silence_end: 2.8 | silence_duration: 1.6
[silencedetect @ 0x1] silence_start: 10
[silencedetect @ 0x1] silence_end: 11.5 | silence_duration: 1.5
`;
  const s = parseSilences(stderr);
  assert.equal(s.length, 2);
  assert.deepEqual(s[0], { start: 1.2, end: 2.8, duration: 1.6 });
  assert.equal(s[1].duration, 1.5);
});

test('parseSilences ignores unmatched starts', () => {
  const s = parseSilences('silence_start: 3.0\n');
  assert.deepEqual(s, []);
});

test('buildDetectArgs and filter use thresholds', () => {
  const args = buildDetectArgs('in.wav', { db: -30, min: 0.8 });
  assert.equal(args[args.indexOf('-af') + 1], 'silencedetect=noise=-30dB:d=0.8');
  assert.deepEqual(args.slice(-3), ['-f', 'null', '-']);
  const f = silenceremoveFilter({ db: -30, min: 0.8 });
  assert.match(f, /start_threshold=-30dB/);
  assert.match(f, /stop_duration=0\.8/);
});
