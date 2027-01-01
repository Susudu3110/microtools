import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseUrlInfo } from '../src/tools/urlinfo.js';
import { ipcalc } from '../src/tools/ipcalc.js';
import { lookupStatus } from '../src/tools/httpstatus.js';
import { lookupMime } from '../src/tools/mime.js';
import { parseSemver, compareSemver, bumpSemver } from '../src/tools/semver.js';
import { parseRegexSpec, matchAll } from '../src/tools/regex-test.js';
import { escapeRegex } from '../src/tools/regex-escape.js';
import { explainCron } from '../src/tools/cron.js';
import { generatePassword } from '../src/tools/passgen.js';
import { generateUuids } from '../src/tools/uuidgen.js';
import { shuffleLines } from '../src/tools/shuffle.js';
import { lintCommit } from '../src/tools/commitlint.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(ROOT, 'bin');
const runBin = (name, args, opts = {}) => spawnSync(process.execPath, [path.join(BIN, `${name}.js`), ...args], { encoding: 'utf8', ...opts });

test('urlinfo parses components and repeated query keys', () => {
  const info = parseUrlInfo('https://user:pass@example.com:8443/a/b?x=1&x=2&y=hi#top');
  assert.equal(info.protocol, 'https');
  assert.equal(info.username, 'user');
  assert.equal(info.password, 'pass');
  assert.equal(info.hostname, 'example.com');
  assert.equal(info.port, '8443');
  assert.equal(info.pathname, '/a/b');
  assert.deepEqual(info.query, { x: ['1', '2'], y: 'hi' });
  assert.equal(info.hash, '#top');
  assert.throws(() => parseUrlInfo('not a url'));
  const res = runBin('urlinfo', ['https://example.com/p?q=1', '--json']);
  assert.equal(JSON.parse(res.stdout).query.q, '1');
});

test('ipcalc computes network, broadcast, mask and host ranges', () => {
  const r = ipcalc('192.168.1.10/24');
  assert.equal(r.network, '192.168.1.0');
  assert.equal(r.broadcast, '192.168.1.255');
  assert.equal(r.netmask, '255.255.255.0');
  assert.equal(r.wildcard, '0.0.0.255');
  assert.equal(r.firstHost, '192.168.1.1');
  assert.equal(r.lastHost, '192.168.1.254');
  assert.equal(r.usableHosts, 254);
  assert.equal(r.totalAddresses, 256);
  const small = ipcalc('10.0.0.0/31');
  assert.equal(small.usableHosts, 2);
  assert.equal(small.firstHost, '10.0.0.0');
  const single = ipcalc('10.0.0.5');
  assert.equal(single.network, '10.0.0.5');
  assert.throws(() => ipcalc('999.1.1.1/24'));
  assert.throws(() => ipcalc('10.0.0.1/33'));
  assert.match(runBin('ipcalc', ['192.168.1.10/24']).stdout, /Network\s+192\.168\.1\.0\/24/);
});

test('httpstatus explains codes and handles unknown statuses', () => {
  assert.equal(lookupStatus(404).title, 'Not Found');
  assert.equal(lookupStatus('200').title, 'OK');
  assert.match(lookupStatus(429).description, /Rate limit/i);
  assert.equal(lookupStatus(599).title, 'Unknown');
  assert.match(lookupStatus(599).description, /Server Error/);
  assert.throws(() => lookupStatus(99));
  assert.match(runBin('httpstatus', ['404']).stdout, /404 Not Found/);
  assert.match(runBin('httpstatus', ['--list']).stdout, /404 Not Found/);
});

test('mime looks up extensions and filenames', () => {
  assert.equal(lookupMime('png').mime, 'image/png');
  assert.equal(lookupMime('.png').mime, 'image/png');
  assert.equal(lookupMime('photo.JPG').mime, 'image/jpeg');
  assert.equal(lookupMime('dir/file.webp').mime, 'image/webp');
  assert.equal(lookupMime('nope.zzz').mime, null);
  const res = runBin('mime', ['json']);
  assert.equal(res.stdout.trim(), 'json\tapplication/json');
  assert.equal(runBin('mime', ['zzz']).status, 1);
});

test('semver validates, compares and bumps versions', () => {
  assert.deepEqual(parseSemver('v1.2.3-alpha.1+build'), {
    major: 1, minor: 2, patch: 3, prerelease: ['alpha', '1'], build: 'build',
  });
  assert.equal(compareSemver('1.0.0', '1.0.0'), 0);
  assert.equal(compareSemver('1.0.0-alpha', '1.0.0'), -1);
  assert.equal(compareSemver('1.0.0-alpha.2', '1.0.0-alpha.10'), -1);
  assert.equal(compareSemver('2.0.0', '1.99.99'), 1);
  assert.equal(bumpSemver('1.2.3', 'major'), '2.0.0');
  assert.equal(bumpSemver('1.2.3', 'minor'), '1.3.0');
  assert.equal(bumpSemver('1.2.3', 'patch'), '1.2.4');
  assert.throws(() => parseSemver('1.2'));
  assert.equal(runBin('semver', ['compare', '1.0.0', '2.0.0']).stdout.trim(), '-1');
  assert.equal(runBin('semver', ['validate', 'nope']).status, 1);
});

test('regex-test parses patterns and finds all matches', () => {
  assert.deepEqual(parseRegexSpec('/a(b)/i'), { source: 'a(b)', flags: 'i' });
  assert.deepEqual(parseRegexSpec('foo', 'm'), { source: 'foo', flags: 'm' });
  const matches = matchAll('(?<word>[a-z]+)', 'g', 'one two');
  assert.equal(matches.length, 2);
  assert.equal(matches[0].match, 'one');
  assert.equal(matches[0].named.word, 'one');
  assert.equal(matches[1].index, 4);
  const hit = runBin('regex-test', ['\\d+', '--json'], { input: 'a1 b22' });
  assert.equal(hit.status, 0);
  assert.deepEqual(JSON.parse(hit.stdout).map((m) => m.match), ['1', '22']);
  assert.equal(runBin('regex-test', ['zzz'], { input: 'abc' }).status, 1);
  assert.equal(runBin('regex-test', ['('], { input: 'abc' }).status, 2);
  const quiet = runBin('regex-test', ['a', '--quiet'], { input: 'cat' });
  assert.equal(quiet.status, 0);
  assert.equal(quiet.stdout, '');
});

test('regex-escape escapes all regex metacharacters', () => {
  assert.equal(escapeRegex('a.b*c?+'), 'a\\.b\\*c\\?\\+');
  assert.equal(escapeRegex('(x)[y]{2}|^$\\'), '\\(x\\)\\[y\\]\\{2\\}\\|\\^\\$\\\\');
  assert.equal(runBin('regex-escape', ['a+b']).stdout.trim(), 'a\\+b');
});

test('cron explains fields, names, ranges and steps', () => {
  const c = explainCron('*/15 9-17 * * mon-fri');
  assert.deepEqual(c.minutes.slice(0, 4), [0, 15, 30, 45]);
  assert.deepEqual(c.hours, [9, 10, 11, 12, 13, 14, 15, 16, 17]);
  assert.deepEqual(c.daysOfWeek, [1, 2, 3, 4, 5]);
  assert.match(c.description, /every 15 minutes/);
  assert.match(c.description, /mon \(1\)/);
  const named = explainCron('0 0 1 jan *');
  assert.deepEqual(named.months, [1]);
  assert.deepEqual(named.daysOfMonth, [1]);
  assert.throws(() => explainCron('* * *'));
  assert.throws(() => explainCron('60 * * * *'));
  assert.match(runBin('cron', ['0 12 * * *']).stdout, /at hour 12/);
});

test('passgen creates secure passwords with selected character classes', () => {
  const p = generatePassword({ length: 24 });
  assert.equal(p.length, 24);
  assert.match(p, /[a-z]/);
  assert.match(p, /[A-Z]/);
  assert.match(p, /[0-9]/);
  assert.match(p, /[^A-Za-z0-9]/);
  assert.notEqual(generatePassword({ length: 32 }), generatePassword({ length: 32 }));
  assert.match(generatePassword({ length: 10, lower: true, upper: false, digits: false, symbols: false }), /^[a-z]{10}$/);
  assert.match(generatePassword({ length: 8, charset: 'ab' }), /^[ab]{8}$/);
  assert.throws(() => generatePassword({ length: 2 }));
  assert.throws(() => generatePassword({ length: 0 }));
  const res = runBin('passgen', ['--count', '3', '--length', '12', '--lowercase-only']);
  assert.equal(res.stdout.trim().split('\n').length, 3);
});

test('uuidgen produces valid v4 UUID variants', () => {
  const [u] = generateUuids(1);
  assert.match(u, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const [compact] = generateUuids(1, { dashes: false, upper: true });
  assert.match(compact, /^[0-9A-F]{32}$/);
  assert.equal(generateUuids(5).length, 5);
  const res = runBin('uuidgen', ['--count', '2']);
  assert.equal(res.stdout.trim().split('\n').length, 2);
});

test('shuffle is deterministic with a seed and supports pick', () => {
  const lines = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(shuffleLines(lines, { seed: 42 }), shuffleLines(lines, { seed: 42 }));
  assert.deepEqual([...shuffleLines(lines, { seed: 42 })].sort(), lines);
  const picked = shuffleLines(lines, { seed: 42, pick: 2 });
  assert.equal(picked.length, 2);
  assert.deepEqual(picked, shuffleLines(lines, { seed: 42 }).slice(0, 2));
  const res = runBin('shuffle', ['--seed', '1', '--pick', '2'], { input: lines.join('\n') });
  assert.equal(res.stdout.trim().split('\n').length, 2);
});

test('commitlint validates Conventional Commit headers and bodies', () => {
  assert.equal(lintCommit('feat(api): add pagination').ok, true);
  assert.equal(lintCommit('fix!: drop old endpoint').breaking, true);
  const withBody = lintCommit('docs: update readme\n\nLonger explanation.');
  assert.equal(withBody.ok, true);
  assert.equal(lintCommit('').ok, false);
  const badType = lintCommit('feature: add thing');
  assert.equal(badType.ok, false);
  assert.match(badType.errors.join(' '), /Unknown type/);
  const bad = lintCommit('Feat: Add thing.\nBody right after');
  assert.equal(bad.ok, false);
  assert.equal(bad.errors.length >= 3, true);
  const res = runBin('commitlint', [], { input: 'chore: tidy files\n' });
  assert.equal(res.status, 0);
  assert.match(res.stdout, /^OK: chore: tidy files/);
  assert.equal(runBin('commitlint', [], { input: 'bad message\n' }).status, 1);
});
