import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  scanText, scanDir, parseEnvExample, compareEnv, mergeEnvExample,
} from '../src/tools/envdoc.js';

test('scanText finds env usage across languages', () => {
  const js = scanText(`
    const a = process.env.API_KEY;
    const b = process.env["SECRET_TOKEN"];
    const c = import.meta.env.VITE_BACKEND_URL;
    const d = import.meta.env.MODE;
  `, 'app.js', '.js');
  assert.deepEqual([...js.keys()].sort(), ['API_KEY', 'SECRET_TOKEN', 'VITE_BACKEND_URL']);
  assert.deepEqual(js.get('API_KEY'), ['app.js:2']);

  const py = scanText(`
import os
os.environ["DB_URL"]
os.environ.get("PORT")
os.getenv("DEBUG")
`, 'x.py', '.py');
  assert.deepEqual([...py.keys()].sort(), ['DB_URL', 'DEBUG', 'PORT']);

  const go = scanText('key := os.Getenv("STRIPE_KEY")\n', 'main.go', '.go');
  assert.deepEqual([...go.keys()], ['STRIPE_KEY']);

  const rb = scanText('ENV["RAILS_ENV"]\n', 'a.rb', '.rb');
  assert.deepEqual([...rb.keys()], ['RAILS_ENV']);

  const sh = scanText('echo "$HOME $MY_VAR ${OTHER_VAR}"\n', 'run.sh', '.sh');
  assert.deepEqual([...sh.keys()].sort(), ['MY_VAR', 'OTHER_VAR']);
});

test('parseEnvExample keeps comments and ignores blanks', () => {
  const m = parseEnvExample(`# api key for upstream
API_KEY=abc

# the port
PORT=
export DEBUG=true
`);
  assert.equal(m.size, 3);
  assert.equal(m.get('API_KEY').comment, 'api key for upstream');
  assert.equal(m.get('DEBUG').value, 'true');
});

test('compareEnv finds missing and unused keys', () => {
  const used = new Map([['A', new Set(['x.js:1'])], ['B', new Set(['y.js:2'])]]);
  const doc = parseEnvExample('B=\nC=\n');
  const { missing, unused } = compareEnv(used, doc);
  assert.deepEqual(missing, ['A']);
  assert.deepEqual(unused, ['C']);
  const excluded = compareEnv(used, doc, ['A']);
  assert.deepEqual(excluded.missing, []);
});

test('mergeEnvExample appends missing keys with usage comments', () => {
  const used = new Map([['NEW_VAR', new Set(['src/a.js:4', 'src/b.js:9'])]]);
  const out = mergeEnvExample('OLD=1\n', ['NEW_VAR'], used);
  assert.match(out, /OLD=1/);
  assert.match(out, /# Used in: src\/a\.js:4, src\/b\.js:9\nNEW_VAR=/);
  const again = mergeEnvExample(out, ['NEW_VAR'], used);
  assert.equal(again, out);
});

test('scanDir walks source files and skips node_modules', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'envdoc-'));
  try {
    fs.writeFileSync(path.join(dir, '.env.example'), 'DOCUMENTED=\n');
    fs.mkdirSync(path.join(dir, 'src'));
    fs.writeFileSync(path.join(dir, 'src', 'a.js'), 'console.log(process.env.SECRET, process.env.DOCUMENTED);\n');
    fs.mkdirSync(path.join(dir, 'node_modules', 'pkg'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'node_modules', 'pkg', 'i.js'), 'process.env.IGNORED_VAR;\n');
    const used = scanDir(dir);
    assert.deepEqual([...used.keys()].sort(), ['DOCUMENTED', 'SECRET']);
    assert.deepEqual([...used.get('SECRET')], ['src/a.js:1']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
