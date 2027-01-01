import { parseArgs, fail, readInput } from '../util.js';

export function unwrapText(text, { join = ' ' } = {}) {
  const blocks = String(text).replace(/\r\n/g, '\n').trim().split(/\n\s*\n/);
  return blocks
    .map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean).join(join))
    .filter(Boolean)
    .join('\n\n');
}

export function help() {
  return `unwrap — join wrapped lines back into paragraphs

Usage:
  unwrap [file|-] [--join <sep>]

Blank lines separate paragraphs; lines inside a paragraph are joined with a space
(or --join, e.g. --join "" for CJK text).`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No input provided');
  const join = typeof args.join === 'string' ? args.join : ' ';
  console.log(unwrapText(input, { join }));
}
