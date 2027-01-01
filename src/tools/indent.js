import { parseArgs, fail, numberOption, readInput, writeText } from '../util.js';

export function indentText(text, { by = 2, unindent = false } = {}) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  if (!unindent) {
    return lines.map((l) => (l === '' ? l : ' '.repeat(by) + l)).join('\n');
  }
  return lines.map((l) => {
    let removed = 0;
    while (removed < by && l[removed] === ' ') removed++;
    return l.slice(removed);
  }).join('\n');
}

export function help() {
  return `indent — add or remove leading indentation

Usage:
  indent [file|-] [--by <n>] [--unindent]

Options:
  --by <n>     number of spaces (default 2)
  --unindent   remove up to n leading spaces per line`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const by = numberOption(args.by, 'by', 2);
  if (by < 0 || !Number.isInteger(by)) fail('--by must be a non-negative integer');
  const input = await readInput(args._[0] || '-');
  if (input === '') fail('No input provided');
  writeText(indentText(input.replace(/\n$/, ''), { by, unindent: !!args.unindent }));
}
