import { parseArgs, fail, readInput } from '../util.js';

export function reverseText(text, mode = 'chars') {
  const s = String(text).replace(/\r\n/g, '\n');
  if (mode === 'chars') return [...s].reverse().join('');
  if (mode === 'words') return s.split(/\s+/).filter(Boolean).reverse().join(' ');
  if (mode === 'lines') {
    const trailing = s.endsWith('\n');
    const lines = s.replace(/\n$/, '').split('\n').reverse();
    return lines.join('\n') + (trailing ? '\n' : '');
  }
  fail('mode must be chars, words or lines');
}

export function help() {
  return `reverse — reverse characters, words or lines

Usage:
  reverse [file|-] [--chars | --words | --lines]

Options:
  --chars   reverse every character (default)
  --words   reverse word order
  --lines   reverse line order`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (input === '') fail('No input provided');
  const mode = args.lines ? 'lines' : args.words ? 'words' : 'chars';
  const out = reverseText(input, mode);
  process.stdout.write(out.endsWith('\n') ? out : `${out}\n`);
}
