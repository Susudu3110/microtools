import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { githubSlug, parseMarkdownHeadings, buildToc } from '../src/tools/mdtoc.js';
import { extractMarkdownLinks, isLocalLink, checkLinks } from '../src/tools/mdlink.js';
import { formatMarkdownTables } from '../src/tools/mdtable.js';
import { markdownStats } from '../src/tools/mdcount.js';
import { renderLicense, LICENSES } from '../src/tools/license.js';
import { renderGitignore, GITIGNORE_TEMPLATES } from '../src/tools/gitignore.js';
import { renderEditorconfig } from '../src/tools/editorconfig.js';
import { formatChangelog } from '../src/tools/changelog.js';
import { renderTree } from '../src/tools/tree.js';
import { humanBytes, findBigFiles } from '../src/tools/findbig.js';
import { findEmpty } from '../src/tools/findempty.js';
import { countFiles } from '../src/tools/countfiles.js';
import { findDuplicates } from '../src/tools/dupes.js';
import { explainMode } from '../src/tools/perms.js';
import { parseBytes, formatBytes } from '../src/tools/bytes.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(ROOT, 'bin');
const runBin = (name, args, opts = {}) => spawnSync(process.execPath, [path.join(BIN, `${name}.js`), ...args], { encoding: 'utf8', ...opts });

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'microtools-test-'));
}

test('mdtoc extracts headings, skips code fences and disambiguates duplicate anchors', () => {
  assert.equal(githubSlug('Hello, **World**!'), 'hello-world');
  assert.equal(githubSlug('C++ & Node.js'), 'c-nodejs');
  const md = '# Title\n## Install\n```\n# not a heading\n```\n## Install\n### `code` [link](http://x)\n';
  const heads = parseMarkdownHeadings(md);
  assert.deepEqual(heads.map((h) => [h.level, h.text]), [[1, 'Title'], [2, 'Install'], [2, 'Install'], [3, 'code link']]);
  assert.equal(buildToc(md), '- [Title](#title)\n  - [Install](#install)\n  - [Install](#install-1)\n    - [code link](#code-link)');
  assert.equal(buildToc(md, { min: 2, max: 2 }), '- [Install](#install)\n- [Install](#install-1)');
  const res = runBin('mdtoc', [], { input: md });
  assert.match(res.stdout, /\[Title\]\(#title\)/);
});

test('mdlink extracts links and checks local targets', () => {
  const md = '[site](https://example.com) [local](docs/a.md) ![img](pic.png "title") [anchor](#x)';
  const links = extractMarkdownLinks(md);
  assert.equal(links.length, 4);
  assert.deepEqual(links[2], { image: true, text: 'img', target: 'pic.png' });
  assert.equal(isLocalLink('docs/a.md'), true);
  assert.equal(isLocalLink('https://x.test'), false);
  assert.equal(isLocalLink('#anchor'), false);
  const dir = tempDir();
  try {
    fs.mkdirSync(path.join(dir, 'docs'));
    fs.writeFileSync(path.join(dir, 'docs/a.md'), '# A');
    const results = checkLinks(md, dir);
    assert.deepEqual(results.map((r) => [r.target, r.exists]), [['docs/a.md', true], ['pic.png', false]]);
    const target = path.join(dir, 'x.md');
    fs.writeFileSync(target, md);
    assert.equal(runBin('mdlink', [target, '--check']).status, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('mdtable aligns cells and preserves alignment markers', () => {
  const md = '| name | count | note |\n|:---|:---:|---:|\n| a | 12 | hi |\n| longer | 3 | x \\| y |';
  const out = formatMarkdownTables(md);
  const lines = out.split('\n');
  assert.equal(lines.length, 4);
  assert.equal(lines[0], '| name   | count |   note |');
  assert.equal(lines[1], '| :----- | :---: | -----: |');
  assert.equal(lines[2], '| a      |  12   |     hi |');
  assert.equal(lines[3], '| longer |   3   | x \\| y |');
  assert.ok(lines.every((l) => l.length === lines[0].length));
  const res = runBin('mdtable', [], { input: '|a|b|\n|-|-|\n|1|2|' });
  assert.match(res.stdout, /\| a   \| b   \|/);
});

test('mdcount counts prose, headings, links, images, code and reading time', () => {
  const md = '# Title\n\nHello [link](x) and ![img](y).\n\n```js\nconst x = 1;\n```\n';
  const s = markdownStats(md, { wpm: 60 });
  assert.equal(s.words, 5);
  assert.equal(s.headings, 1);
  assert.equal(s.links, 1);
  assert.equal(s.images, 1);
  assert.equal(s.codeBlocks, 1);
  assert.equal(s.readSeconds, 5);
  assert.equal(typeof s.chars, 'number');
  const res = runBin('mdcount', ['--json'], { input: md });
  assert.equal(JSON.parse(res.stdout).words, 5);
});

test('license renders templates with holder and year', () => {
  assert.ok(LICENSES.includes('mit') && LICENSES.includes('bsd3'));
  const mit = renderLicense('mit', { holder: 'Jane Doe', year: 2027 });
  assert.match(mit, /MIT License/);
  assert.match(mit, /Copyright \(c\) 2027 Jane Doe/);
  assert.match(renderLicense('isc', { holder: 'X', year: 2020 }), /ISC License/);
  assert.match(renderLicense('bsd2', { holder: 'X', year: 2020 }), /BSD 2-Clause/);
  assert.match(renderLicense('bsd3', { holder: 'X', year: 2020 }), /Neither the name/);
  assert.match(renderLicense('unlicense'), /public domain/);
  assert.throws(() => renderLicense('proprietary'));
  assert.match(runBin('license', ['mit', '--holder', 'Sudu', '--year', '2027']).stdout, /Sudu/);
  assert.equal(runBin('license', ['--list']).stdout.trim().split('\n').length, LICENSES.length);
});

test('gitignore renders stack templates and options', () => {
  assert.ok(GITIGNORE_TEMPLATES.includes('node'));
  const text = renderGitignore(['node', 'python']);
  assert.match(text, /node_modules\//);
  assert.match(text, /__pycache__\//);
  assert.match(text, /\n\n/);
  assert.throws(() => renderGitignore(['node', 'unknown-stack']));
  const dir = tempDir();
  try {
    const out = path.join(dir, '.gitignore');
    const res = runBin('gitignore', ['node', 'env', '--out', out]);
    assert.equal(res.status, 0);
    assert.match(fs.readFileSync(out, 'utf8'), /node_modules\//);
    assert.match(runBin('gitignore', ['--list']).stdout, /rust/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('editorconfig generates defaults and custom indentation', () => {
  const def = renderEditorconfig();
  assert.match(def, /root = true/);
  assert.match(def, /indent_style = space/);
  assert.match(def, /indent_size = 2/);
  const tab = renderEditorconfig({ indent: 'tab', eol: 'crlf' });
  assert.match(tab, /indent_style = tab/);
  assert.match(tab, /indent_size = tab/);
  assert.match(tab, /end_of_line = crlf/);
  assert.match(runBin('editorconfig', ['--indent', '4']).stdout, /indent_size = 4/);
  assert.equal(runBin('editorconfig', ['--indent', '3']).status, 1);
});

test('changelog groups conventional commits into sections', () => {
  const out = formatChangelog(
    ['feat(api): add search', 'fix: handle empty input', 'docs: update readme', 'random change', 'Merge branch main'],
    { version: 'v1.2.0', date: '2027-01-01' },
  );
  assert.match(out, /^## v1\.2\.0 — 2027-01-01/);
  assert.match(out, /### Features\n- add search \(api\)/);
  assert.match(out, /### Fixes\n- handle empty input/);
  assert.match(out, /### Documentation\n- update readme/);
  assert.match(out, /### Other Changes\n- random change/);
  assert.ok(!out.includes('Merge branch'));
  assert.match(runBin('changelog', ['.']).stdout, /^## Unreleased/);
});

test('tree renders directory hierarchy with depth and hidden options', () => {
  const dir = tempDir();
  try {
    fs.mkdirSync(path.join(dir, 'src'));
    fs.mkdirSync(path.join(dir, 'node_modules'));
    fs.mkdirSync(path.join(dir, '.hidden'));
    fs.writeFileSync(path.join(dir, 'src', 'a.js'), 'x');
    fs.writeFileSync(path.join(dir, '.env'), 'SECRET=1');
    const res = renderTree(dir, { depth: 2, sizes: true });
    assert.match(res.text, /src\//);
    assert.match(res.text, /a\.js/);
    assert.ok(!res.text.includes('node_modules'));
    assert.ok(!res.text.includes('.env'));
    assert.match(res.text, /1 directories, 1 files/);
    const all = renderTree(dir, { depth: 1, all: true, skipNoise: false });
    assert.match(all.text, /node_modules\//);
    assert.match(all.text, /.hidden\//);
    assert.match(all.text, /\.env/);
    assert.equal(res.files, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('findbig sorts largest files and humanizes sizes', () => {
  assert.equal(humanBytes(512), '512 B');
  assert.equal(humanBytes(1024), '1.00 KiB');
  assert.equal(humanBytes(1024 * 1024 * 2.5), '2.50 MiB');
  const dir = tempDir();
  try {
    fs.writeFileSync(path.join(dir, 'small.txt'), 'a');
    fs.writeFileSync(path.join(dir, 'big.txt'), 'x'.repeat(5000));
    fs.writeFileSync(path.join(dir, 'mid.txt'), 'y'.repeat(100));
    const rows = findBigFiles(dir, { count: 2 });
    assert.deepEqual(rows.map((r) => path.basename(r.path)), ['big.txt', 'mid.txt']);
    assert.equal(rows[0].size, 5000);
    const filtered = findBigFiles(dir, { minSize: 1000 });
    assert.equal(filtered.length, 1);
    assert.match(runBin('findbig', [dir, '--count', '1']).stdout, /big\.txt/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('findempty finds zero-byte files and empty directories once', () => {
  const dir = tempDir();
  try {
    fs.mkdirSync(path.join(dir, 'empty'));
    fs.mkdirSync(path.join(dir, 'nested'));
    fs.mkdirSync(path.join(dir, 'nested', 'inner-empty'));
    fs.writeFileSync(path.join(dir, 'zero.txt'), '');
    fs.writeFileSync(path.join(dir, 'nested', 'data.txt'), 'x');
    const res = findEmpty(dir);
    assert.equal(res.files.length, 1);
    assert.match(res.files[0], /zero\.txt$/);
    assert.equal(res.dirs.length, 2);
    assert.equal(res.dirs.filter((d) => path.basename(d) === 'empty').length, 1);
    assert.equal(res.dirs.filter((d) => path.basename(d) === 'inner-empty').length, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('countfiles totals files by extension and skips noise', () => {
  const dir = tempDir();
  try {
    fs.mkdirSync(path.join(dir, 'node_modules'));
    fs.mkdirSync(path.join(dir, 'src'));
    fs.writeFileSync(path.join(dir, 'src', 'a.js'), '1234');
    fs.writeFileSync(path.join(dir, 'src', 'b.js'), '12');
    fs.writeFileSync(path.join(dir, 'src', 'c.md'), '#');
    fs.writeFileSync(path.join(dir, 'Makefile'), 'all:');
    fs.writeFileSync(path.join(dir, 'node_modules', 'x.js'), 'ignored');
    const res = countFiles(dir);
    assert.equal(res.total, 4);
    assert.equal(res.types[0].ext, '.js');
    assert.equal(res.types[0].count, 2);
    assert.ok(res.types.some((t) => t.ext === '(no extension)'));
    assert.ok(!res.types.some((t) => t.count > 2));
    assert.equal(res.bytes, 11);
    assert.match(runBin('countfiles', [dir, '--top', '1']).stdout, /2  \.js/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('dupes groups identical files by content and reports waste', () => {
  const dir = tempDir();
  try {
    fs.writeFileSync(path.join(dir, 'a.txt'), 'same content');
    fs.writeFileSync(path.join(dir, 'b.txt'), 'same content');
    fs.writeFileSync(path.join(dir, 'c.txt'), 'other');
    fs.writeFileSync(path.join(dir, 'empty1'), '');
    fs.writeFileSync(path.join(dir, 'empty2'), '');
    const groups = findDuplicates(dir);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].files.length, 2);
    assert.equal(groups[0].size, 'same content'.length);
    assert.equal(groups[0].wasted, 'same content'.length);
    assert.match(runBin('dupes', [dir]).stdout, /2 copies/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('perms explains octal and symbolic modes including special bits', () => {
  assert.deepEqual(explainMode('755'), {
    octal: '755', symbolic: 'rwxr-xr-x',
    labels: { owner: 'rwx', group: 'r-x', other: 'r-x', suid: false, sgid: false, sticky: false },
  });
  const setuid = explainMode('4755');
  assert.equal(setuid.symbolic, 'rwsr-xr-x');
  assert.equal(setuid.labels.suid, true);
  const sticky = explainMode('1777');
  assert.equal(sticky.symbolic, 'rwxrwxrwt');
  assert.equal(sticky.labels.sticky, true);
  assert.equal(explainMode('rwxr-xr-x').octal, '755');
  assert.throws(() => explainMode('999'));
  assert.throws(() => explainMode('rwx'));
  assert.match(runBin('perms', ['644']).stdout, /644 \(rw-r--r--\)/);
});

test('bytes parses decimal/binary units and formats sizes', () => {
  assert.equal(parseBytes('1KB'), 1000);
  assert.equal(parseBytes('1KiB'), 1024);
  assert.equal(parseBytes('1.5MiB'), 1572864);
  assert.equal(parseBytes('2 gb'), 2000000000);
  assert.equal(parseBytes('42'), 42);
  assert.throws(() => parseBytes('-1MB'));
  assert.throws(() => parseBytes('12XB'));
  assert.equal(formatBytes(1572864), '1.5 MiB');
  assert.equal(formatBytes(1000), '1000 B');
  assert.equal(runBin('bytes', ['1MiB', '--bytes']).stdout.trim(), '1048576');
  assert.deepEqual(JSON.parse(runBin('bytes', ['1kB', '--json']).stdout), { bytes: 1000, human: '1000 B' });
});
