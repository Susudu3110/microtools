import test from 'node:test';
import assert from 'node:assert/strict';
import {
  scanTextForTodos, toMarkdown, toMarkdownTable, issueFor,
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

test('issueFor builds a clean title and body', () => {
  const it = { tag: 'FIXME', owner: 'alice', text: 'handle empty input', file: 'src/a.js', line: 2 };
  const issue = issueFor(it);
  assert.match(issue.title, /^\[FIXME\] src\/a\.js:2 — handle empty input$/);
  assert.match(issue.body, /`src\/a\.js` line 2/);
  assert.match(issue.body, /Suggested owner: \*\*alice\*\*/);
});
