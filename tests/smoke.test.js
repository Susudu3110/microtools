import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TOOLS, TOOL_NAMES, CATEGORIES, VERSION } from '../src/manifest.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(ROOT, 'bin');

function runBin(name, args) {
  return spawnSync(process.execPath, [path.join(BIN, `${name}.js`), ...args], { encoding: 'utf8' });
}

test('manifest is consistent with tool sources, bins and package.json', () => {
  assert.equal(TOOLS.length, 100);
  assert.equal(new Set(TOOL_NAMES).size, 100, 'tool names must be unique');
  const srcTools = fs.readdirSync(path.join(ROOT, 'src/tools')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));
  assert.deepEqual([...srcTools].sort(), [...TOOL_NAMES].sort());
  const bins = fs.readdirSync(BIN).filter((f) => f.endsWith('.js') && f !== 'microtools.js').map((f) => f.slice(0, -3));
  assert.deepEqual([...bins].sort(), [...TOOL_NAMES].sort());
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.version, VERSION);
  assert.deepEqual(Object.keys(pkg.bin).sort(), ['microtools', ...TOOL_NAMES].sort());
  for (const category of CATEGORIES) {
    assert.ok(category.tools.length > 0, `${category.name} should not be empty`);
  }
});

test('every tool prints help and exits 0', () => {
  for (const tool of TOOL_NAMES) {
    const res = runBin(tool, ['--help']);
    assert.equal(res.status, 0, `${tool} --help failed: ${res.stderr}`);
    assert.match(res.stdout, /Usage:/, `${tool} help missing usage`);
  }
});

test('microtools dispatcher lists tools and runs one', () => {
  const list = runBin('microtools', ['list']);
  assert.equal(list.status, 0);
  assert.equal(list.stdout.trim().split('\n').length, TOOLS.length);
  const version = runBin('microtools', ['--version']);
  assert.match(version.stdout, /microtools \d+\.\d+\.\d+/);
  assert.ok(version.stdout.includes(VERSION));
  const bad = runBin('microtools', ['nope']);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Unknown tool/);
  const viaDispatcher = runBin('microtools', ['contrast', '#000', '#fff', '--json']);
  assert.equal(viaDispatcher.status, 0);
  const parsed = JSON.parse(viaDispatcher.stdout);
  assert.equal(parsed[0].ratio, 21);
});

test('tools exit non-zero with a clean message on missing input', () => {
  for (const [tool, args] of [['srtkit', ['clean']], ['cropfit', ['x.mp4']], ['contrast', ['#fff']]]) {
    const res = runBin(tool, args);
    assert.notEqual(res.status, 0, `${tool} should fail`);
    assert.ok(res.stderr.length > 0);
  }
});
