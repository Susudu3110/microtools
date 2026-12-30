import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  scanTextForTodos, toMarkdown, toMarkdownTable, issueFor, filterNewItems, main,
} from '../src/tools/todo2issue.js';

const SRC = `// TODO: clean up this parser
// FIXME(alice): handle empty input
const x = 1; // HACK fix later (owner: bob)
/* XXX this is fragile */
const ok = 'nothing here';
// nothing to report: TODOS
`;

test('scanTextForTodos extracts tags, owners and text', () => {
  const items = scanTextForTodos(SRC, 'src/a.js');
  assert.equal(items.length, 4);
  assert.deepEqual(items.map((i) => i.tag), ['TODO', 'FIXME', 'HACK', 'XXX']);
  assert.equal(items[0].line, 1);
  assert.equal(items[0].text, 'clean up this parser');
  assert.equal(items[1].owner, 'alice');
  assert.equal(items[1].text, 'handle empty input');
  assert.equal(items[2].owner, 'bob');
  assert.equal(items[3].text, 'this is fragile');
});

test('toMarkdown produces a checklist with counts', () => {
  const items = scanTextForTodos(SRC, 'src/a.js');
  const md = toMarkdown(items);
  assert.match(md, /## TODO report \(4\)/);
  assert.match(md, /1 FIXME/);
  assert.match(md, /- \[ \] \*\*FIXME\*\* `src\/a\.js:2` — handle empty input — owner: alice/);
  assert.match(toMarkdown([]), /No TODO/);
});

test('toMarkdownTable escapes pipes', () => {
  const md = toMarkdownTable([{ tag: 'TODO', owner: null, text: 'a | b', file: 'f.js', line: 3 }]);
  assert.match(md, /\| f\.js \| 3 \| TODO \|  \| a \\\| b \|/);
});

test('create checks all pages before filing and leaves dry runs offline', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'todo2issue-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'a.js'), '// TODO: old\n// FIXME: new\n');
  const args = [dir, '--create', '--repo', 'demo/project'];
  t.mock.method(console, 'log', () => {});
  const messages = [];
  t.mock.method(console, 'error', (message) => messages.push(message));
  const created = [];
  let queries = 0;
  const page = (nodes, hasNextPage = false) => ({
    data: { repository: { issues: { nodes, pageInfo: { hasNextPage } } } },
  });
  const gh = (cmd, argv) => {
    assert.equal(cmd, 'gh');
    if (argv[0] === '--version') return;
    if (argv[0] === 'api') {
      queries++;
      assert.ok(argv.includes('--paginate') && argv.includes('--slurp'));
      const pages = [page([{ title: 'Unrelated' }], true), page([{ title: '[TODO] a.js:1 — old' }])];
      return { stdout: JSON.stringify(pages) };
    }
    assert.deepEqual(argv.slice(0, 2), ['issue', 'create']);
    created.push(argv[argv.indexOf('--title') + 1]);
    return { stdout: 'created' };
  };

  await main(args, gh);
  assert.equal(queries, 0);
  assert.deepEqual(created, []);
  await main([...args, '--yes'], gh);
  assert.deepEqual(created, ['[FIXME] a.js:2 — new']);
  assert.equal(messages.at(-1), 'created 1, skipped 1');
  await main([...args, '--yes', '--force'], gh);
  assert.equal(queries, 1);
  assert.equal(messages.at(-1), 'created 2, skipped 0');
  for (const pages of [[], [page([], true)], [{ errors: [{ message: 'unavailable' }] }]]) {
    await assert.rejects(main([...args, '--yes'], (cmd, argv) =>
      argv[0] === 'api' ? { stdout: JSON.stringify(pages) } : gh(cmd, argv)), /existing issues/);
  }
  assert.equal(created.length, 3);
});

test('issueFor builds a clean title and body', () => {
  const it = { tag: 'FIXME', owner: 'alice', text: 'handle empty input', file: 'src/a.js', line: 2 };
  const issue = issueFor(it);
  assert.match(issue.title, /^\[FIXME\] src\/a\.js:2 — handle empty input$/);
  assert.match(issue.body, /`src\/a\.js` line 2/);
  assert.match(issue.body, /Suggested owner: \*\*alice\*\*/);
});
