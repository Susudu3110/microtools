import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { convertUnit, convertAll } from '../src/tools/unitconv.js';
import { percentOf, percentOfWhole, percentChange } from '../src/tools/percent.js';
import { validateZone, formatInZone, parseWhen } from '../src/tools/tz.js';
import { luhnCheckDigit, luhnValid } from '../src/tools/luhn.js';
import { renderTable } from '../src/tools/table.js';
import { safeResolve } from '../src/tools/serve.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(ROOT, 'bin');
const runBin = (name, args, opts = {}) => spawnSync(process.execPath, [path.join(BIN, `${name}.js`), ...args], { encoding: 'utf8', ...opts });

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'microtools-utils-'));
}

test('unitconv converts length, mass, data, time and temperature', () => {
  assert.ok(Math.abs(convertUnit(10, 'km', 'mi') - 6.213711922) < 1e-6);
  assert.equal(convertUnit(1, 'kg', 'g'), 1000);
  assert.equal(convertUnit(1, 'GiB', 'MiB'), 1024);
  assert.equal(convertUnit(1, 'day', 'h'), 24);
  assert.equal(convertUnit(100, 'c', 'f'), 212);
  assert.ok(Math.abs(convertUnit(32, 'f', 'c')) < 1e-9);
  assert.ok(Math.abs(convertUnit(0, 'c', 'k') - 273.15) < 1e-9);
  assert.throws(() => convertUnit(1, 'kg', 'm'));
  assert.throws(() => convertUnit(1, 'nope', 'm'));
  assert.equal(convertAll(1, 'm').length, 8);
  assert.equal(convertAll(0, 'c').length, 3);
  assert.match(runBin('unitconv', ['10', 'km', '--to', 'mi']).stdout, /10 km = 6\.213711922 mi/);
  assert.match(runBin('unitconv', ['1', 'GiB']).stdout, /= 1073741824 b/);
});

test('percent calculates shares and changes including CLI --change', () => {
  assert.equal(percentOf(15, 200), 30);
  assert.equal(percentOfWhole(25, 200), 12.5);
  assert.equal(percentChange(100, 120), 20);
  assert.equal(percentChange(100, 50), -50);
  assert.throws(() => percentOfWhole(1, 0));
  assert.throws(() => percentChange(0, 1));
  assert.equal(runBin('percent', ['15', '--of', '200']).stdout.trim(), '15% of 200 = 30');
  assert.equal(runBin('percent', ['25', '200']).stdout.trim(), '25 is 12.5% of 200');
  const changed = runBin('percent', ['--change', '100', '80']);
  assert.equal(changed.status, 0, changed.stderr);
  assert.equal(changed.stdout.trim(), '20% decrease (100 → 80)');
  const changedJson = runBin('percent', ['--change', '100', '125', '--json']);
  assert.equal(JSON.parse(changedJson.stdout).percentChange, 25);
});

test('tz formats instants across IANA zones and parses times', () => {
  assert.equal(validateZone('UTC'), 'UTC');
  assert.throws(() => validateZone('Mars/Olympus'));
  const date = parseWhen('2027-01-01T12:00:00Z');
  assert.equal(date.toISOString(), '2027-01-01T12:00:00.000Z');
  assert.equal(parseWhen('1700000000').getTime(), 1700000000000);
  const utc = formatInZone(date, 'UTC');
  assert.equal(utc.local, '2027-01-01 12:00:00');
  assert.match(utc.abbr, /UTC|GMT/);
  assert.equal(formatInZone(date, 'Asia/Kolkata').local, '2027-01-01 17:30:00');
  assert.equal(formatInZone(date, 'America/New_York').local, '2027-01-01 07:00:00');
  const res = runBin('tz', ['--at', '2027-01-01T12:00:00Z', '--to', 'UTC,Asia/Kolkata']);
  assert.match(res.stdout, /Asia\/Kolkata\s+2027-01-01 17:30:00/);
});

test('luhn validates numbers and generates check digits', () => {
  assert.equal(luhnCheckDigit('7992739871'), '3');
  assert.equal(luhnValid('79927398713'), true);
  assert.equal(luhnValid('7992 7398 713'), true);
  assert.equal(luhnValid('79927398710'), false);
  assert.throws(() => luhnCheckDigit(''));
  assert.throws(() => luhnValid('12a4'));
  assert.equal(runBin('luhn', ['--generate', '7992739871']).stdout.trim(), '79927398713');
  const bad = runBin('luhn', ['79927398710']);
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /NOT valid/);
});

test('table renders JSON and CSV input as aligned ASCII', () => {
  const out = renderTable([{ a: 1, b: 'x' }, { a: 22, b: 'yy' }]);
  assert.equal(out, [
    '+----+----+',
    '| a  | b  |',
    '+----+----+',
    '| 1  | x  |',
    '| 22 | yy |',
    '+----+----+',
  ].join('\n'));
  assert.equal(renderTable([{ a: 'line\nbreak' }]).split('\n')[3], '| line break |');
  assert.throws(() => renderTable([]));
  const fromJson = runBin('table', [], { input: '[{"name":"A","n":1}]' });
  assert.match(fromJson.stdout, /\| name \| n \|/);
  const fromCsv = runBin('table', ['--delimiter', ';'], { input: 'a;b\n1;2\n' });
  assert.match(fromCsv.stdout, /\| 1\s+\| 2\s+\|/);
});

test('serve safeResolve blocks path traversal and escapes root', () => {
  const root = path.resolve('/tmp/site-root');
  assert.equal(safeResolve(root, '/index.html'), path.join(root, 'index.html'));
  assert.equal(safeResolve(root, '/../secret'), null);
  assert.equal(safeResolve(root, '/%2e%2e/secret'), null);
  assert.equal(safeResolve(root, '/a/../../b'), null);
  assert.throws(() => safeResolve(root, '/%E0%A4%A'));
});

test('serve runs a static HTTP server with CORS, SPA fallback and method checks', async () => {
  const dir = tempDir();
  fs.writeFileSync(path.join(dir, 'index.html'), '<h1>Home</h1>');
  fs.writeFileSync(path.join(dir, 'hello.txt'), 'hello world');
  const child = spawn(process.execPath, [path.join(BIN, 'serve.js'), dir, '--port', '0', '--cors', '--spa'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    const url = await new Promise((resolve, reject) => {
      let buf = '';
      const timer = setTimeout(() => reject(new Error(`server did not start: ${buf}`)), 5000);
      child.stdout.on('data', (chunk) => {
        buf += chunk;
        const m = buf.match(/http:\/\/127\.0\.0\.1:\d+/);
        if (m) { clearTimeout(timer); resolve(m[0]); }
      });
      child.once('exit', (code) => { clearTimeout(timer); reject(new Error(`server exited early: ${code}`)); });
    });
    const request = (pathname, method = 'GET') => new Promise((resolve, reject) => {
      const req = http.request(`${url}${pathname}`, { method }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }));
      });
      req.on('error', reject);
      req.end();
    });
    const file = await request('/hello.txt');
    assert.equal(file.status, 200);
    assert.equal(file.body, 'hello world');
    assert.equal(file.headers['content-type'], 'text/plain');
    assert.equal(file.headers['access-control-allow-origin'], '*');
    const spa = await request('/unknown/route');
    assert.equal(spa.status, 200);
    assert.equal(spa.body, '<h1>Home</h1>');
    const missing = await request('/nope.txt', 'HEAD');
    assert.equal(missing.status, 200);
    const post = await request('/hello.txt', 'POST');
    assert.equal(post.status, 405);
  } finally {
    child.kill('SIGTERM');
    await new Promise((resolve) => child.once('exit', resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
