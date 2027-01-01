import { parseArgs, fail, readInput, writeText } from '../util.js';

export function dedupeLines(text, { ignoreCase = false, count = false } = {}) {
  const map = new Map();
  for (const line of String(text).replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')) {
    const key = ignoreCase ? line.toLowerCase() : line;
    if (!map.has(key)) map.set(key, { line, n: 0 });
    map.get(key).n++;
  }
  return [...map.values()].map(({ line, n }) => (count ? `${n}\t${line}` : line)).join('\n');
}

export function help() {
  return `dedupe — remove duplicate lines from input

Usage:
  dedupe [file|-] [--ignore-case] [--count]

Options:
  --ignore-case   treat "Foo" and "foo" as duplicates
  --count         prefix each line with its occurrence count`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (input === '') fail('No input provided');
  writeText(dedupeLines(input, { ignoreCase: !!args['ignore-case'], count: !!args.count }));
}
