import { parseArgs, fail, numberOption } from '../util.js';
import { run } from '../util.js';

const GROUPS = { feat: 'Features', fix: 'Fixes', perf: 'Performance', docs: 'Documentation', refactor: 'Refactoring', test: 'Tests', build: 'Build', ci: 'CI', chore: 'Chores', style: 'Style', revert: 'Reverts' };

export function formatChangelog(commits, { version = 'Unreleased', date = new Date().toISOString().slice(0, 10) } = {}) {
  const groups = new Map();
  for (const raw of commits) {
    const subject = String(raw).trim();
    if (!subject || /^Merge (?:branch|pull request)/i.test(subject)) continue;
    const m = subject.match(/^(\w+)(?:\(([^)]+)\))?!?:\s+(.+)$/);
    let key = 'Other Changes';
    let text = subject;
    if (m) {
      key = GROUPS[m[1].toLowerCase()] || 'Other Changes';
      text = m[3] + (m[2] ? ` (${m[2]})` : '');
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(`- ${text}`);
  }
  const order = ['Features', 'Fixes', 'Performance', 'Documentation', 'Refactoring', 'Tests', 'Build', 'CI', 'Chores', 'Style', 'Reverts', 'Other Changes'];
  const out = [`## ${version} — ${date}`, ''];
  for (const g of order) {
    if (!groups.has(g)) continue;
    out.push(`### ${g}`, ...groups.get(g), '');
  }
  return out.join('\n').trimEnd() + '\n';
}

export function help() {
  return `changelog — generate a Markdown changelog from git commits

Usage:
  changelog [repo-dir] [--version <label>] [--since <ref>] [--count <n>] [--out <file>]

Options:
  --since <ref>   only commits after ref (e.g. v0.1.0 or 30.days.ago)
  --count <n>     limit number of commits
  --version <s>   heading label (default Unreleased)
  --out <file>    write to file instead of stdout

Groups Conventional Commits into Features, Fixes, Performance and more.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const dir = args._[0] || '.';
  const logArgs = ['-C', dir, 'log', '--format=%s', '-n', String(numberOption(args.count, 'count', 200))];
  if (typeof args.since === 'string') logArgs.push(`${args.since}..HEAD`);
  const res = run('git', logArgs);
  const commits = res.stdout.split('\n').filter((l) => l.trim());
  if (!commits.length) fail('No commits found');
  const text = formatChangelog(commits, { version: typeof args.version === 'string' ? args.version : 'Unreleased' });
  if (args.out) {
    const fs = await import('node:fs');
    fs.writeFileSync(args.out, text);
    console.log(`Wrote ${args.out}`);
  } else process.stdout.write(text);
}
