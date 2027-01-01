import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { formatJson, sortKeysDeep } from '../src/tools/jsonfmt.js';
import { parsePath, getPath } from '../src/tools/jsonget.js';
import { jsonPaths } from '../src/tools/jsonkeys.js';
import { jsonToCsv } from '../src/tools/json2csv.js';
import { csvToJson } from '../src/tools/csv2json.js';
import { csvToMarkdown } from '../src/tools/csv2md.js';
import { jsonlToArray, arrayToJsonl, normalizeJsonl } from '../src/tools/jsonl.js';
import { deepMerge } from '../src/tools/jsonmerge.js';
import { diffJson } from '../src/tools/jsondiff.js';
import { csvStats } from '../src/tools/csvstats.js';
import { parseCsv, csvEscape, toCsv, toObjects } from '../src/csv.js';
import { encodeBase64, decodeBase64 } from '../src/tools/b64.js';
import { encodeUrlComponent, decodeUrlComponent } from '../src/tools/urlcode.js';
import { escapeHtml, unescapeHtml } from '../src/tools/htmlcode.js';
import { encodeHex, decodeHex } from '../src/tools/hexcode.js';
import { parseRadix, parseBigIntValue, toRadix } from '../src/tools/numbase.js';
import { toRoman, fromRoman } from '../src/tools/roman.js';
import { parseTimestamp, formatTimestamp } from '../src/tools/tstamp.js';
import { parseDuration, formatDuration } from '../src/tools/duration.js';
import { parseColorSpec, rgbToHex, rgbToHsl, hslToRgb } from '../src/tools/colorconv.js';
import { crc32 } from '../src/tools/crc32.js';
import { hashBuffer } from '../src/tools/hashsum.js';
import { numberToWords } from '../src/tools/numwords.js';
import { charInfo } from '../src/tools/charinfo.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(ROOT, 'bin');
const runBin = (name, args, opts = {}) => spawnSync(process.execPath, [path.join(BIN, `${name}.js`), ...args], { encoding: 'utf8', ...opts });

test('CSV helper parses quotes, newlines, custom delimiters and escapes', () => {
  const text = 'name,note\r\nAlice,"hello, ""world"""\r\nBob,"line1\nline2"\r\n';
  const parsed = parseCsv(text);
  assert.deepEqual(parsed.header, ['name', 'note']);
  assert.deepEqual(parsed.rows, [['Alice', 'hello, "world"'], ['Bob', 'line1\nline2']]);
  assert.deepEqual(toObjects(parsed), [{ name: 'Alice', note: 'hello, "world"' }, { name: 'Bob', note: 'line1\nline2' }]);
  assert.equal(csvEscape('a,b'), '"a,b"');
  assert.equal(csvEscape('a"b'), '"a""b"');
  assert.equal(toCsv([['1', 'x,y']], ['a', 'b']), 'a,b\n1,"x,y"');
  assert.deepEqual(parseCsv('a;b\n1;2\n', { delimiter: ';' }).rows, [['1', '2']]);
  assert.throws(() => parseCsv('a\n"open'));
});

test('jsonfmt formats, minifies, sorts keys and rejects invalid JSON', () => {
  const src = '{"b":1,"a":{"z":2,"y":3}}';
  assert.equal(formatJson(src), '{\n  "b": 1,\n  "a": {\n    "z": 2,\n    "y": 3\n  }\n}');
  assert.equal(formatJson(src, { minify: true }), src);
  assert.equal(formatJson(src, { sortKeys: true, minify: true }), '{"a":{"y":3,"z":2},"b":1}');
  assert.deepEqual(sortKeysDeep({ b: [{ z: 1, a: 2 }], a: 1 }), { a: 1, b: [{ a: 2, z: 1 }] });
  assert.throws(() => formatJson('{nope}'));
});

test('jsonget parses dot/bracket paths and finds values', () => {
  assert.deepEqual(parsePath('users[0].name'), ['users', 0, 'name']);
  assert.deepEqual(parsePath('["a.b"]'), ['a.b']);
  const data = { a: { list: [{ x: 7 }] }, nil: null };
  assert.deepEqual(getPath(data, 'a.list[0].x'), { found: true, value: 7 });
  assert.deepEqual(getPath(data, 'a.missing'), { found: false });
  assert.deepEqual(getPath(data, 'toString'), { found: true, value: Object.prototype.toString });
  const res = runBin('jsonget', ['a.list[0].x'], { input: JSON.stringify(data) });
  assert.equal(res.stdout.trim(), '7');
  const missing = runBin('jsonget', ['nope'], { input: '{}' });
  assert.equal(missing.status, 2);
});

test('jsonkeys lists leaf paths with optional depth limit', () => {
  const data = { a: 1, b: { c: [2, { d: 3 }] }, empty: {} };
  assert.deepEqual(jsonPaths(data), ['a', 'b.c[0]', 'b.c[1].d', 'empty']);
  assert.deepEqual(jsonPaths(data, { maxDepth: 1 }), ['a', 'b', 'empty']);
  assert.deepEqual(jsonPaths(data, { maxDepth: 2 }), ['a', 'b.c', 'empty']);
  const res = runBin('jsonkeys', ['--json'], { input: JSON.stringify(data) });
  assert.deepEqual(JSON.parse(res.stdout), ['a', 'b.c[0]', 'b.c[1].d', 'empty']);
});

test('json2csv converts arrays of objects with union columns', () => {
  const csv = jsonToCsv([{ a: 1, b: 'x,y' }, { b: 'z', c: { d: 2 } }]);
  assert.equal(csv, 'a,b,c\n1,"x,y",\n,z,"{""d"":2}"');
  assert.equal(jsonToCsv([]), '');
  assert.throws(() => jsonToCsv([1, 2]));
  const res = runBin('json2csv', [], { input: '[{"a":1,"b":true}]' });
  assert.equal(res.stdout.trim(), 'a,b\n1,true');
});

test('csv2json handles typed values and array output', () => {
  const json = JSON.parse(csvToJson('a,b,c\n1,true,hello\n2,false,\n', { typed: true }));
  assert.deepEqual(json, [{ a: 1, b: true, c: 'hello' }, { a: 2, b: false, c: '' }]);
  const arr = runBin('csv2json', ['--array'], { input: 'a,b\n1,2\n3,4\n' });
  assert.deepEqual(JSON.parse(arr.stdout), [['1', '2'], ['3', '4']]);
});

test('csv2md renders header, escapes pipes and aligns columns', () => {
  assert.equal(
    csvToMarkdown('name,note\nA,x|y\nB,"line\nbreak"\n'),
    '| name | note |\n| --- | --- |\n| A | x\\|y |\n| B | line break |',
  );
  assert.match(csvToMarkdown('a,b\n1,2\n', { align: 'right' }), /\| ---: \| ---: \|/);
  const res = runBin('csv2md', [], { input: 'h1,h2\nv1,v2\n' });
  assert.equal(res.stdout, '| h1 | h2 |\n| --- | --- |\n| v1 | v2 |\n');
});

test('jsonl validates, converts and normalizes JSON Lines', () => {
  const text = '{"a": 1}\n\n{"b":[2,3]}\n';
  assert.deepEqual(jsonlToArray(text), [{ a: 1 }, { b: [2, 3] }]);
  assert.equal(arrayToJsonl('[{"a":1},{"b":2}]'), '{"a":1}\n{"b":2}');
  assert.equal(normalizeJsonl(text), '{"a":1}\n{"b":[2,3]}');
  assert.throws(() => jsonlToArray('{"a":1}\nnope'));
  assert.throws(() => arrayToJsonl('{"a":1}'));
  const res = runBin('jsonl', ['--to-array'], { input: '{"a":1}\n{"a":2}\n' });
  assert.deepEqual(JSON.parse(res.stdout), [{ a: 1 }, { a: 2 }]);
});

test('jsonmerge deep-merges objects and optionally concatenates arrays', () => {
  const a = { x: 1, nested: { a: true, b: 2 }, list: [1, 2] };
  const b = { x: null, nested: { b: 3, c: 4 }, list: [3] };
  assert.deepEqual(deepMerge(a, b), { x: null, nested: { a: true, b: 3, c: 4 }, list: [3] });
  assert.deepEqual(deepMerge(a, b, { concatArrays: true }).list, [1, 2, 3]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'microtools-merge-'));
  try {
    const f1 = path.join(dir, 'a.json');
    const f2 = path.join(dir, 'b.json');
    fs.writeFileSync(f1, '{"a":{"x":1},"list":[1]}');
    fs.writeFileSync(f2, '{"a":{"y":2},"list":[2]}');
    const res = runBin('jsonmerge', [f1, f2, '--concat-arrays']);
    assert.deepEqual(JSON.parse(res.stdout), { a: { x: 1, y: 2 }, list: [1, 2] });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('jsondiff reports added, removed, changed paths and arrays', () => {
  const a = { same: 1, gone: true, nested: { x: 1 }, arr: [1, 2] };
  const b = { same: 1, added: 'y', nested: { x: 2 }, arr: [1, 3, 4] };
  const diff = diffJson(a, b);
  assert.deepEqual(diff, [
    { path: 'added', type: 'added', after: 'y' },
    { path: 'arr[1]', type: 'changed', before: 2, after: 3 },
    { path: 'arr[2]', type: 'added', after: 4 },
    { path: 'gone', type: 'removed', before: true },
    { path: 'nested.x', type: 'changed', before: 1, after: 2 },
  ]);
  assert.deepEqual(diffJson({ a: 1 }, { a: 1 }), []);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'microtools-diff-'));
  try {
    const f1 = path.join(dir, 'a.json');
    const f2 = path.join(dir, 'b.json');
    fs.writeFileSync(f1, '{"a":1}');
    fs.writeFileSync(f2, '{"a":2}');
    assert.equal(runBin('jsondiff', [f1, f2, '--json']).status, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('csvstats computes numeric stats and ignores text columns', () => {
  const stats = csvStats('name,score,blank\nA,10,\nB,20,\nC,30,\n');
  assert.equal(stats.rows, 3);
  assert.equal(stats.columns, 3);
  const score = stats.columns_detail.find((c) => c.name === 'score');
  assert.equal(score.numeric, true);
  assert.equal(score.min, 10);
  assert.equal(score.max, 30);
  assert.equal(score.mean, 20);
  assert.equal(score.empty, 0);
  const name = stats.columns_detail.find((c) => c.name === 'name');
  assert.equal(name.numeric, false);
  assert.equal(name.unique, 3);
  const blank = stats.columns_detail.find((c) => c.name === 'blank');
  assert.equal(blank.empty, 3);
  assert.equal(blank.numeric, false);
  assert.equal(csvStats('id,val\n1,1e2\n2,.\n').columns_detail[1].numeric, false);
});

test('base64 encodes/decodes bytes and supports URL-safe mode', () => {
  const buf = Buffer.from('hello world');
  assert.equal(encodeBase64(buf), 'aGVsbG8gd29ybGQ=');
  assert.equal(decodeBase64('aGVsbG8gd29ybGQ=').toString(), 'hello world');
  const url = encodeBase64(Buffer.from([0xfb, 0xff]), true);
  assert.equal(url, '-_8');
  assert.deepEqual([...decodeBase64(url, true)], [0xfb, 0xff]);
  assert.throws(() => decodeBase64('not base64!!'));
  const res = runBin('b64', [], { input: 'hi' });
  assert.equal(res.stdout.trim(), 'aGk=');
});

test('urlcode encodes/decodes components and full URLs', () => {
  assert.equal(encodeUrlComponent('a b/c?d=é'), 'a%20b%2Fc%3Fd%3D%C3%A9');
  assert.equal(decodeUrlComponent('a%20b%2Fc'), 'a b/c');
  const res = runBin('urlcode', ['hello world']);
  assert.equal(res.stdout.trim(), 'hello%20world');
  const dec = runBin('urlcode', ['hello%20world', '--decode']);
  assert.equal(dec.stdout.trim(), 'hello world');
});

test('htmlcode escapes and unescapes named and numeric entities', () => {
  assert.equal(escapeHtml('a < b & "c" \'d\''), 'a &lt; b &amp; &quot;c&quot; &#39;d&#39;');
  assert.equal(unescapeHtml('&lt;b&gt; &amp; &#39;x&#39; &#x1F600; &copy;'), "<b> & 'x' 😀 ©");
  assert.equal(unescapeHtml('&unknown;'), '&unknown;');
  const res = runBin('htmlcode', [], { input: '<p>hi</p>\n' });
  assert.equal(res.stdout.trim(), '&lt;p&gt;hi&lt;/p&gt;');
});

test('hexcode encodes/decodes and validates hex input', () => {
  assert.equal(encodeHex('AB'), '4142');
  assert.equal(encodeHex('AB', true), '41 42');
  assert.equal(decodeHex('41 42').toString(), 'AB');
  assert.equal(decodeHex('0x41:0x42').toString(), 'AB');
  assert.throws(() => decodeHex('4'));
  assert.throws(() => decodeHex('zz'));
  assert.equal(runBin('hexcode', ['AB']).stdout.trim(), '4142');
  assert.equal(runBin('hexcode', ['4142', '--decode']).stdout, 'AB');
});

test('numbase parses radix values and formats big integers', () => {
  assert.equal(parseRadix('hex'), 16);
  assert.equal(parseRadix(36), 36);
  assert.throws(() => parseRadix(1));
  assert.equal(parseBigIntValue('ff', 16), 255n);
  assert.equal(parseBigIntValue('0b1010'), 10n);
  assert.equal(parseBigIntValue('-0x10'), -16n);
  assert.equal(toRadix(255n, 2), '11111111');
  assert.equal(runBin('numbase', ['255', '--to', 'hex']).stdout.trim(), 'ff');
  const all = runBin('numbase', ['16']).stdout;
  assert.match(all, /bin 10000/);
  assert.match(all, /hex 10/);
});

test('roman converts both ways and rejects invalid numerals', () => {
  assert.equal(toRoman(1), 'I');
  assert.equal(toRoman(1994), 'MCMXCIV');
  assert.equal(toRoman(3999), 'MMMCMXCIX');
  assert.equal(fromRoman('MCMXCIV'), 1994);
  assert.equal(fromRoman('mmxxvii'), 2027);
  assert.throws(() => toRoman(0));
  assert.throws(() => toRoman(4000));
  assert.throws(() => fromRoman('IIII'));
  assert.equal(runBin('roman', ['2027']).stdout.trim(), 'MMXXVII');
});

test('tstamp parses dates/unix values and formats modes', () => {
  const d = parseTimestamp('1700000000');
  assert.equal(d.toISOString(), '2023-11-14T22:13:20.000Z');
  assert.equal(parseTimestamp('1700000000000').toISOString(), '2023-11-14T22:13:20.000Z');
  assert.equal(formatTimestamp(d, 'unix'), '1700000000');
  assert.equal(formatTimestamp(d, 'ms'), '1700000000000');
  assert.equal(formatTimestamp(d, 'date'), '2023-11-14');
  assert.match(runBin('tstamp', ['--date']).stdout, /^\d{4}-\d{2}-\d{2}\n$/);
});

test('duration parses units, clock forms and formats human output', () => {
  assert.equal(parseDuration('1h30m'), 5400);
  assert.equal(parseDuration('1:02:03'), 3723);
  assert.equal(parseDuration('2.5m'), 150);
  assert.equal(parseDuration('500ms'), 0.5);
  assert.equal(formatDuration(5400), '1h 30m');
  assert.equal(formatDuration(0), '0s');
  assert.equal(formatDuration(-90), '-1m 30s');
  assert.throws(() => parseDuration('abc'));
  assert.equal(runBin('duration', ['1h30m']).stdout.trim(), '5400');
});

test('colorconv converts hex, RGB and HSL', () => {
  assert.deepEqual(parseColorSpec('#f80'), { r: 255, g: 136, b: 0 });
  assert.deepEqual(parseColorSpec('rgb(10, 20, 30)'), { r: 10, g: 20, b: 30 });
  assert.deepEqual(parseColorSpec('hsl(0, 100%, 50%)'), { r: 255, g: 0, b: 0 });
  assert.equal(rgbToHex({ r: 255, g: 136, b: 0 }), '#ff8800');
  assert.deepEqual(rgbToHsl({ r: 255, g: 0, b: 0 }), { h: 0, s: 100, l: 50 });
  assert.deepEqual(hslToRgb(240, 100, 50), { r: 0, g: 0, b: 255 });
  assert.match(runBin('colorconv', ['#ff8800']).stdout, /hsl\(32, 100%, 50%\)/);
});

test('crc32 and hashsum match known digests', () => {
  assert.equal(crc32('hello').toString(16).padStart(8, '0'), '3610a686');
  assert.equal(hashBuffer('hello', 'sha256'), '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
  assert.equal(hashBuffer('hello', 'md5'), '5d41402abc4b2a76b9719d911017c592');
  assert.throws(() => hashBuffer('x', 'nope'));
  assert.equal(runBin('crc32', [], { input: 'hello' }).stdout.trim(), '3610a686');
  assert.equal(runBin('hashsum', ['--algo', 'md5'], { input: 'hello' }).stdout.trim(), '5d41402abc4b2a76b9719d911017c592');
});

test('numwords spells integers including negatives and scales', () => {
  assert.equal(numberToWords(0), 'zero');
  assert.equal(numberToWords(21), 'twenty-one');
  assert.equal(numberToWords(123), 'one hundred twenty-three');
  assert.equal(numberToWords(-42), 'negative forty-two');
  assert.equal(numberToWords('1000000'), 'one million');
  assert.equal(numberToWords('1000000001'), 'one billion one');
  assert.throws(() => numberToWords('12.5'));
  assert.equal(runBin('numwords', ['123']).stdout.trim(), 'one hundred twenty-three');
});

test('charinfo reports code point, bytes, HTML and URL forms', () => {
  const rows = charInfo('Aé😀');
  assert.equal(rows.length, 3);
  assert.equal(rows[0].codePoint, 'U+0041');
  assert.equal(rows[1].utf8, 'c3a9');
  assert.equal(rows[2].decimal, 0x1f600);
  assert.equal(rows[0].html, '&#65;');
  const res = runBin('charinfo', ['A']);
  assert.match(res.stdout, /U\+0041/);
});
