import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChapters, validateChapters, formatChapters } from '../src/tools/chapters.js';

const cues = Array.from({ length: 15 }, (_, i) => ({
  start: i * 20,
  end: i * 20 + 15,
  text: `Topic number ${i} continues here with more words`,
}));
// duration = 14*20 + 15 = 295

test('buildChapters picks cue-aligned boundaries every N seconds', () => {
  const ch = buildChapters(cues, { every: 60, min: 10 });
  assert.deepEqual(ch.map((c) => c.start), [0, 60, 120, 180, 240]);
  assert.deepEqual(ch.map((c) => c.time), ['0:00', '1:00', '2:00', '3:00', '4:00']);
  assert.equal(ch[0].title, 'Intro');
  assert.equal(ch[1].title, 'Topic number 3 continues here with');
  assert.deepEqual(validateChapters(ch, 295, 10), []);
});

test('buildChapters supports --count and custom labels/intro', () => {
  const ch = buildChapters(cues, { count: 4, min: 10, labels: ['Start', 'Middle', 'More', 'End'] });
  assert.equal(ch.length, 4);
  assert.deepEqual(ch.map((c) => c.title), ['Start', 'Middle', 'More', 'End']);
  assert.deepEqual(ch.map((c) => c.start), [0, 80, 160, 240]);
  const intro = buildChapters(cues, { every: 60, intro: 'Cold open' });
  assert.equal(intro[0].title, 'Cold open');
});

test('validateChapters flags YouTube rule violations', () => {
  const tooFew = buildChapters(cues.slice(0, 2), { every: 60 });
  const p1 = validateChapters(tooFew, 35, 10);
  assert.ok(p1.some((p) => /at least 3 chapters/.test(p)));
  const badStarts = [
    { start: 1, title: 'A' }, { start: 5, title: 'B' }, { start: 40, title: 'C' },
  ];
  const p2 = validateChapters(badStarts, 60, 10);
  assert.ok(p2.some((p) => /start at 0:00/.test(p)));
  assert.ok(p2.some((p) => /"A" is shorter than 10s/.test(p)));
  assert.ok(!p2.some((p) => /"B" is shorter/.test(p)));
  const shortLast = [
    { start: 0, title: 'A' }, { start: 10, title: 'B' }, { start: 55, title: 'C' },
  ];
  assert.ok(validateChapters(shortLast, 60, 10).some((p) => /Last chapter/.test(p)));
});

test('formatChapters outputs youtube / markdown / json', () => {
  const ch = [{ start: 0, time: '0:00', title: 'Intro' }, { start: 65, time: '1:05', title: 'The twist' }];
  assert.equal(formatChapters(ch, 'youtube'), '0:00 Intro\n1:05 The twist\n');
  assert.match(formatChapters(ch, 'markdown'), /- `0:00` Intro/);
  assert.equal(JSON.parse(formatChapters(ch, 'json')).length, 2);
});
