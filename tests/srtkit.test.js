import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSubs, serializeSrt, serializeVtt, shiftCues, retimeCues, cleanCues, cueStats,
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
