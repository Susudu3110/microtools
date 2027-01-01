import { parseArgs, fail, readInput } from '../util.js';

export function sortLines(text, { numeric = false, reverse = false, unique = false, ignoreCase = false } = {}) {
  let lines = String(text).replace(/\r\n/g, '\n').split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  if (unique) {
    const seen = new Set();
    lines = lines.filter((l) => {
      const k = ignoreCase ? l.toLowerCase() : l;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  const cmp = numeric
    ? (a, b) => (Number.parseFloat(a) || 0) - (Number.parseFloat(b) || 0)
    : (a, b) => (ignoreCase ? a.toLowerCase() : a).localeCompare(ignoreCase ? b.toLowerCase() : b);
  lines.sort(cmp);
  if (reverse) lines.reverse();
  return lines.join('\n');
}

export function help() {
  return `sortlines — sort lines of text

Usage:
  sortlines [file|-] [--numeric] [--reverse] [--unique] [--ignore-case]

Options:
  --numeric       compare leading numbers numerically
  --reverse       sort descending
  --unique        drop duplicate lines
  --ignore-case   case-insensitive sort/dedupe`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (input === '') fail('No input provided');
  console.log(sortLines(input, {
    numeric: !!args.numeric, reverse: !!args.reverse, unique: !!args.unique, ignoreCase: !!args['ignore-case'],
  }));
}
