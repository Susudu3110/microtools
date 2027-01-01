import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSubs, serializeSrt, serializeVtt, shiftCues, retimeCues, cleanCues, splitCues, cueStats,
} from '../src/tools/srtkit.js';

const SRT = `1
00:00:01,000 --> 00:00:03,000
<i>Hello</i>   world

2
00:00:02,500 --> 00:00:05,000
{\\an8}Overlapping cue

3
00:00:06,000 --> 00:00:05,000
bad timing

4
00:00:07,000 --> 00:00:08,000
   
`;

test('parseSubs reads cues and ignores junk', () => {
  const cues = parseSubs(SRT);
  assert.equal(cues.length, 4);
  assert.equal(cues[0].start, 1);
  assert.equal(cues[0].end, 3);
  assert.match(cues[0].text, /Hello/);
});

test('cleanCues strips tags, drops empty/bad cues, fixes overlaps', () => {
  const cleaned = cleanCues(parseSubs(SRT));
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].text, 'Hello world');
  assert.equal(cleaned[1].text, 'Overlapping cue');
  assert.equal(cleaned[0].end, 2.5);
});

test('shiftCues clamps at zero; retimeCues scales', () => {
  const cues = parseSubs(SRT);
  const shifted = shiftCues(cues, -2);
  assert.equal(shifted[0].start, 0);
  assert.equal(shifted[0].end, 1);
  assert.equal(shifted[1].start, 0.5);
  const fast = retimeCues(cues, 0.5);
  assert.equal(fast[0].start, 0.5);
  assert.equal(fast[0].end, 1.5);
  assert.throws(() => retimeCues(cues, 0));
});

test('serializers produce valid SRT and VTT', () => {
  const cues = [{ start: 1, end: 2.5, text: 'Hi\nthere' }];
  const srt = serializeSrt(cues);
  assert.equal(srt, '1\n00:00:01,000 --> 00:00:02,500\nHi\nthere\n');
  const vtt = serializeVtt(cues);
  assert.match(vtt, /^WEBVTT\n\n1\n00:00:01\.000 --> 00:00:02\.500\nHi\nthere\n/);
});

test('splitCues keeps whole words and gives a longer caption more time', () => {
  const cue = Object.freeze({ start: 1, end: 6, text: 'aa bb\ncccccc' });
  const parts = splitCues([cue], { maxChars: 6 });
  assert.deepEqual(parts, [
    { start: 1, end: 3, text: 'aa bb' },
    { start: 3, end: 6, text: 'cccccc' },
  ]);
  assert.deepEqual(parseSubs(serializeSrt(parts)), parts);
});

test('splitCues can limit duration alone and share millisecond boundaries', () => {
  const cue = { start: 0.1, end: 4.101, text: 'one two six' };
  const parts = splitCues([cue], { maxDur: 2 });
  assert.deepEqual(parts, [
    { start: 0.1, end: 1.434, text: 'one' },
    { start: 1.434, end: 2.767, text: 'two' },
    { start: 2.767, end: 4.101, text: 'six' },
  ]);
  assert.deepEqual(parseSubs(serializeVtt(parts)), parts);
});

test('splitCues leaves compliant cues and indivisible words alone', () => {
  const opts = { maxChars: 5, maxDur: 3 };
  const cues = [
    { start: 0, end: 3, text: 'ab\ncd' },
    { start: 4, end: 9, text: 'unbroken' },
    { start: 9, end: 9.001, text: 'no room' },
  ];
  assert.deepEqual(splitCues(cues, opts), cues);
  assert.deepEqual(splitCues([], opts), []);
});

test('splitCues honors both limits without splitting an emoji or normalizing spaces', () => {
  const cue = { start: 1, end: 5, text: '🙂  a bb c d' };
  const result = splitCues([cue], { maxChars: 4, maxDur: 1.9 });
  assert.deepEqual(result.map((c) => c.text), ['🙂  a', 'bb', 'c d']);
  assert.equal(result.at(-1).end, 5);
});

test('splitCues refuses missing, fractional character and invalid time limits', () => {
  for (const opts of [{}, { maxChars: 0 }, { maxChars: 2.5 }, { maxDur: -1 }, { maxDur: NaN }]) {
    assert.throws(() => splitCues([], opts), /--max-/);
  }
});

test('cueStats computes reading speed', () => {
  const cues = [
    { start: 0, end: 2, text: 'abcdefghij' }, // 10 chars / 2s = 5 cps
    { start: 2, end: 4, text: 'klmnopqrst' }, // 10 chars / 2s = 5 cps
  ];
  const s = cueStats(cues);
  assert.equal(s.cues, 2);
  assert.equal(s.duration, 4);
  assert.equal(s.totalChars, 20);
  assert.equal(s.charsPerSecond, 5);
  assert.equal(s.longestCue, 2);
  assert.equal(s.readingWarning, false);
  assert.equal(cueStats([]).cues, 0);
});
