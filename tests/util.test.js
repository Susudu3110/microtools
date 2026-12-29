import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, parseTime, fmtSrt, fmtVtt, fmtClock, numberOption } from '../src/util.js';

test('parseArgs handles flags, values, equals form and negative numbers', () => {
  const a = parseArgs(['file.srt', 'extra', '--by', '-1.5', '--json', '--out=x.txt', '--dry-run']);
  assert.deepEqual(a._, ['file.srt', 'extra']);
  assert.equal(a.by, '-1.5');
  assert.equal(a.json, true);
  assert.equal(a.out, 'x.txt');
  assert.equal(a['dry-run'], true);
});

test('parseArgs treats -- as end of options', () => {
  const a = parseArgs(['--flag', '--', '--not-a-flag', 'x']);
  assert.equal(a.flag, true);
  assert.deepEqual(a._, ['--not-a-flag', 'x']);
});

test('parseTime supports srt, vtt, short and bare seconds', () => {
  assert.equal(parseTime('00:01:02,500'), 62.5);
  assert.equal(parseTime('01:02.250'), 62.25);
  assert.equal(parseTime('1:02:03.5'), 3723.5);
  assert.equal(parseTime('12.5'), 12.5);
  assert.equal(parseTime('-1.5'), -1.5);
  assert.throws(() => parseTime('nope'));
});

test('formatters', () => {
  assert.equal(fmtSrt(62.5), '00:01:02,500');
  assert.equal(fmtVtt(3723.5), '01:02:03.500');
  assert.equal(fmtSrt(-3), '00:00:00,000');
  assert.equal(fmtClock(7), '0:07');
  assert.equal(fmtClock(62), '1:02');
  assert.equal(fmtClock(3725), '1:02:05');
});

test('numberOption validates', () => {
  assert.equal(numberOption(undefined, 'x', 5), 5);
  assert.equal(numberOption('7', 'x'), 7);
  assert.throws(() => numberOption(undefined, 'x'));
  assert.throws(() => numberOption('abc', 'x'));
});
