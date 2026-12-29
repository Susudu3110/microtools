import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(ROOT, 'bin');

const TOOLS = [
  'srtkit', 'words2caps', 'contactsheet', 'loudnorm', 'stripmeta', 'cropfit',
  'envdoc', 'todo2issue', 'contrast', 'deadair', 'safezone', 'chapters',
];

function runBin(name, args) {
  return spawnSync(process.execPath, [path.join(BIN, `${name}.js`), ...args], { encoding: 'utf8' });
}

test('every tool prints help and exits 0', () => {
  for (const tool of TOOLS) {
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
