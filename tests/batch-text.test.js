import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { slugify } from '../src/tools/slug.js';
import { convertCase, splitWords } from '../src/tools/textcase.js';
import { trimText } from '../src/tools/trimtext.js';
import { dedupeLines } from '../src/tools/dedupe.js';
import { sortLines } from '../src/tools/sortlines.js';
import { wrapText } from '../src/tools/wrap.js';
import { unwrapText } from '../src/tools/unwrap.js';
import { indentText } from '../src/tools/indent.js';
import { toSpaces, toTabs } from '../src/tools/tabs.js';
import { stripAnsi } from '../src/tools/stripansi.js';
import { lorem } from '../src/tools/lorem.js';
import { wordFreq } from '../src/tools/wordfreq.js';
import { countText } from '../src/tools/wordcount.js';
import { reverseText } from '../src/tools/reverse.js';
import { findEmails } from '../src/tools/findemails.js';
import { findUrls } from '../src/tools/findurls.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(ROOT, 'bin');
const runBin = (name, args, opts = {}) => spawnSync(process.execPath, [path.join(BIN, `${name}.js`), ...args], { encoding: 'utf8', ...opts });

test('slugify handles accents, separators and max length', () => {
  assert.equal(slugify('Héllo, World!'), 'hello-world');
  assert.equal(slugify('  Multiple   spaces  '), 'multiple-spaces');
  assert.equal(slugify('foo_bar baz', { sep: '_' }), 'foo_bar_baz');
  assert.equal(slugify('hello world again', { max: 11 }), 'hello-world');
  assert.equal(slugify('!!!'), '');
  const res = runBin('slug', ['Hello World']);
  assert.equal(res.stdout.trim(), 'hello-world');
});

test('convertCase covers all styles and camel splitting', () => {
  assert.deepEqual(splitWords('HTTPServerConfig'), ['HTTP', 'Server', 'Config']);
  assert.equal(convertCase('hello world', 'camel'), 'helloWorld');
  assert.equal(convertCase('hello world', 'pascal'), 'HelloWorld');
  assert.equal(convertCase('hello world', 'snake'), 'hello_world');
  assert.equal(convertCase('hello world', 'kebab'), 'hello-world');
  assert.equal(convertCase('hello world', 'dot'), 'hello.world');
  assert.equal(convertCase('hello world', 'const'), 'HELLO_WORLD');
  assert.equal(convertCase('hello world', 'title'), 'Hello World');
  assert.equal(convertCase('hello world', 'sentence'), 'Hello world');
  assert.throws(() => convertCase('x', 'unknown'));
  const res = runBin('textcase', ['kebab', 'HTTPServerConfig']);
  assert.equal(res.stdout.trim(), 'http-server-config');
});

test('trimText trims lines, collapses blanks and preserves trailing mode', () => {
  assert.equal(trimText('  a  \n\n\n b\n\n'), 'a\n\nb');
  assert.equal(trimText('  a  \n\n\n b\n\n', { collapse: false }), 'a\n\n\nb\n\n');
  assert.equal(trimText('  a  \n b', { trailing: true }), '  a\n b');
  const res = runBin('trimtext', [], { input: '  x  \ny\n' });
  assert.equal(res.stdout, 'x\ny\n');
});

test('dedupeLines removes duplicates with case and count options', () => {
  assert.equal(dedupeLines('a\nb\na\nc'), 'a\nb\nc');
  assert.equal(dedupeLines('Foo\nfoo\nFOO', { ignoreCase: true, count: true }), '3\tFoo');
  const res = runBin('dedupe', [], { input: 'x\ny\nx\n' });
  assert.equal(res.stdout.trim(), 'x\ny');
});

test('sortLines supports numeric, reverse, unique and case-insensitive sorting', () => {
  assert.equal(sortLines('10\n2\n1\n'), '1\n10\n2');
  assert.equal(sortLines('10\n2\n1\n', { numeric: true }), '1\n2\n10');
  assert.equal(sortLines('10\n2\n1', { numeric: true, reverse: true }), '10\n2\n1');
  assert.equal(sortLines('b\nA\na', { ignoreCase: true, unique: true }), 'A\nb');
  const res = runBin('sortlines', ['--numeric'], { input: '10\n2\n' });
  assert.equal(res.stdout, '2\n10\n');
});

test('wrapText and unwrapText round-trip paragraphs', () => {
  const wrapped = wrapText('one two three four five', 9);
  assert.equal(wrapped, 'one two\nthree\nfour five');
  assert.ok(wrapped.split('\n').every((l) => l.length <= 9));
  assert.equal(wrapText('abcdefghij', 4, { hard: true }), 'abcd\nefgh\nij');
  assert.equal(unwrapText('one two\nthree\n\nfour'), 'one two three\n\nfour');
  assert.equal(unwrapText('one two\nthree\n\nfour', { join: '' }), 'one twothree\n\nfour');
  const res = runBin('wrap', ['--width', '5'], { input: 'aa bb cc dd\n' });
  assert.equal(res.stdout, 'aa bb\ncc dd\n');
});

test('indentText adds and removes leading spaces', () => {
  assert.equal(indentText('a\n\nb'), '  a\n\n  b');
  assert.equal(indentText('  a\n b', { unindent: true }), 'a\nb');
  assert.equal(indentText('    a', { by: 4, unindent: true }), 'a');
  const res = runBin('indent', ['--by', '1'], { input: 'x\n' });
  assert.equal(res.stdout, ' x\n');
});

test('toSpaces and toTabs convert tabs and leading indentation', () => {
  assert.equal(toSpaces('a\tb\tc', 2), 'a  b  c');
  assert.equal(toTabs('        code\n    next', 4), '\t\tcode\n\tnext');
  assert.equal(toSpaces('x', 3), 'x');
  const res = runBin('tabs', ['--to-tabs', '2'], { input: '    a\n' });
  assert.equal(res.stdout, '\t\ta\n');
});

test('stripAnsi removes CSI, OSC and simple escapes', () => {
  const colored = '\u001b[31mred\u001b[0m and \u001b]8;;https://x.test\u0007link\u001b]8;;\u0007';
  assert.equal(stripAnsi(colored), 'red and link');
  assert.equal(stripAnsi('\u001b(Bplain'), 'plain');
  const res = runBin('stripansi', [], { input: '\u001b[32mok\u001b[0m\n' });
  assert.equal(res.stdout, 'ok\n');
});

test('lorem is deterministic and honours counts', () => {
  assert.equal(lorem({ seed: 7 }), lorem({ seed: 7 }));
  assert.notEqual(lorem({ seed: 1 }), lorem({ seed: 2 }));
  assert.equal(lorem({ words: 12, seed: 3 }).split(' ').length, 12);
  assert.equal(lorem({ sentences: 3, seed: 3 }).match(/\./g).length, 3);
  assert.equal(lorem({ paragraphs: 2, seed: 3 }).split('\n\n').length, 2);
});

test('wordFreq counts words, filters and sorts by frequency', () => {
  const rows = wordFreq('go Go GO stop stop now');
  assert.deepEqual(rows.slice(0, 2), [['go', 3], ['stop', 2]]);
  assert.deepEqual(rows.find(([w]) => w === 'now'), ['now', 1]);
  assert.deepEqual(wordFreq('a a b', { min: 2 }), [['a', 2]]);
  assert.equal(wordFreq('a b c', { top: 1 }).length, 1);
  const res = runBin('wordfreq', ['--json'], { input: 'x x y' });
  assert.deepEqual(JSON.parse(res.stdout), [{ word: 'x', count: 2 }, { word: 'y', count: 1 }]);
});

test('countText reports lines, words, chars, bytes and reading time', () => {
  const c = countText('one two.\nthree\n', { wpm: 60 });
  assert.equal(c.lines, 2);
  assert.equal(c.words, 3);
  assert.equal(c.chars, 15);
  assert.equal(c.bytes, 15);
  assert.equal(c.sentences, 1);
  assert.equal(c.readSeconds, 3);
  assert.equal(c.readTime, '3s');
  assert.equal(countText('', {}).lines, 0);
  const res = runBin('wordcount', ['--json'], { input: 'a b c' });
  assert.equal(JSON.parse(res.stdout).words, 3);
});

test('reverseText reverses chars, words and lines', () => {
  assert.equal(reverseText('abc', 'chars'), 'cba');
  assert.equal(reverseText('one two three', 'words'), 'three two one');
  assert.equal(reverseText('a\nb\nc\n', 'lines'), 'c\nb\na\n');
  const res = runBin('reverse', ['--words'], { input: 'hello big world\n' });
  assert.equal(res.stdout, 'world big hello\n');
});

test('findEmails dedupes, sorts and can keep duplicates', () => {
  const text = 'Mail A@Example.com, a@example.com or bob@test.org.';
  assert.deepEqual(findEmails(text), ['a@example.com', 'bob@test.org']);
  assert.deepEqual(findEmails(text, { sort: true }), ['a@example.com', 'bob@test.org']);
  assert.equal(findEmails(text, { unique: false }).length, 3);
  const res = runBin('findemails', ['--json'], { input: 'x@y.dev x@y.dev' });
  assert.deepEqual(JSON.parse(res.stdout), ['x@y.dev']);
});

test('findUrls trims trailing punctuation and dedupes', () => {
  const text = 'See https://example.com/a, http://x.test/b?q=1. and https://example.com/a.';
  assert.deepEqual(findUrls(text), ['https://example.com/a', 'http://x.test/b?q=1']);
  assert.equal(findUrls(text, { unique: false }).length, 3);
  const res = runBin('findurls', ['--all'], { input: 'http://a.test http://a.test' });
  assert.equal(res.stdout.trim().split('\n').length, 2);
});
