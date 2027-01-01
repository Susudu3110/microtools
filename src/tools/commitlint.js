import { parseArgs, fail, numberOption, readInput } from '../util.js';

const TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'];

export function lintCommit(message, { maxHeader = 72 } = {}) {
  const errors = [];
  const raw = String(message).replace(/\r\n/g, '\n');
  const lines = raw.split('\n');
  const header = lines[0].trim();
  if (!header) {
    errors.push('Commit message is empty');
    return { ok: false, errors, type: null, scope: null, description: null };
  }
  const m = header.match(/^([a-zA-Z]+)(?:\(([^()]+)\))?(!)?: (.+)$/);
  if (!m) {
    errors.push('Header must match "type(scope)?: description" (Conventional Commits)');
    return { ok: false, errors, type: null, scope: null, description: null };
  }
  const [, typeRaw, scope = null, bang, description] = m;
  const type = typeRaw.toLowerCase();
  if (!TYPES.includes(type)) errors.push(`Unknown type "${typeRaw}" (allowed: ${TYPES.join(', ')})`);
  if (header.length > maxHeader) errors.push(`Header is ${header.length} chars, max is ${maxHeader}`);
  if (!description.trim()) errors.push('Description is empty');
  if (description.trim().endsWith('.')) errors.push('Description should not end with a period');
  if (/^[A-Z]/.test(description)) errors.push('Description should start with lowercase');
  if (lines.length > 1 && lines[1].trim() !== '') errors.push('Separate header and body with a blank line');
  return { ok: errors.length === 0, errors, type, scope, description, breaking: !!bang || /\nBREAKING CHANGE:/.test(raw) };
}

export function help() {
  return `commitlint — validate Conventional Commit messages

Usage:
  commitlint [file|-] [--max <header-length>] [--json]

Checks: allowed type, "type(scope)!: description" header, length, lowercase
description, no trailing period, blank line before body. Exits 1 on errors.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (input === '') fail('No commit message provided');
  const res = lintCommit(input, { maxHeader: numberOption(args.max, 'max', 72) });
  if (args.json) console.log(JSON.stringify(res, null, 2));
  else if (res.ok) console.log(`OK: ${res.type}${res.scope ? `(${res.scope})` : ''}${res.breaking ? '!' : ''}: ${res.description}`);
  else for (const e of res.errors) console.log(`error: ${e}`);
  if (!res.ok) process.exitCode = 1;
}
