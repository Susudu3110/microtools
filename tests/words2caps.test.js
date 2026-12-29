import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeWords, chunkWords } from '../src/tools/words2caps.js';

const w = (word, start, end) => ({ word, start, end });

test('normalizeWords accepts plain arrays and whisper segments', () => {
  const a = normalizeWords({ words: [w(' hi ', 1, 1.5), w('there', 0.5, 0.9)] });
  assert.deepEqual(a.map((x) => x.word), ['there', 'hi']);
  const b = normalizeWords({ segments: [{ words: [w('a', 0, 0.2)] }, { words: [{ text: 'b', start: 0.3, end: 0.5 }] }] });
  assert.deepEqual(b.map((x) => x.word), ['a', 'b']);
  assert.throws(() => normalizeWords({ nope: true }));
});

test('chunkWords splits on maxChars', () => {
  const lines = chunkWords([
    w('one', 0, 0.3), w('two', 0.4, 0.7), w('three', 0.8, 1.1), w('four', 1.2, 1.5),
  ], { maxChars: 8, maxDur: 10, gap: 10 });
  assert.deepEqual(lines.map((l) => l.text), ['one two', 'three', 'four']);
});

test('chunkWords splits on pauses (gap)', () => {
  const lines = chunkWords([
    w('hello', 0, 0.5), w('world', 0.6, 1.0), w('again', 2.0, 2.4),
  ], { maxChars: 40, maxDur: 10, gap: 0.6 });
  assert.equal(lines.length, 2);
  assert.equal(lines[0].text, 'hello world');
  assert.equal(lines[0].start, 0);
  assert.equal(lines[0].end, 1.0);
  assert.equal(lines[1].text, 'again');
});

test('chunkWords splits on maxDur', () => {
  const lines = chunkWords([
    w('a', 0, 0.4), w('b', 0.5, 0.7), w('c', 1.0, 1.5), w('d', 1.6, 1.9),
  ], { maxChars: 100, maxDur: 0.8, gap: 10 });
  assert.deepEqual(lines.map((l) => l.text), ['a b', 'c', 'd']);
});

test('chunkWords sentence mode breaks after punctuation', () => {
  const lines = chunkWords([
    w('Hello.', 0, 0.3), w('World', 0.35, 0.6), w('today.', 0.65, 1.0), w('Next', 1.05, 1.3),
  ], { maxChars: 100, maxDur: 10, gap: 10, sentence: true });
  assert.deepEqual(lines.map((l) => l.text), ['Hello.', 'World today.', 'Next']);
});
