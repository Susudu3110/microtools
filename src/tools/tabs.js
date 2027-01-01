import { parseArgs, fail, numberOption, readInput, writeText } from '../util.js';

export function toSpaces(text, size = 4) {
  return String(text).split('\t').join(' '.repeat(size));
}

export function toTabs(text, size = 4) {
  const pad = ' '.repeat(size);
  return String(text).split('\n').map((line) => {
    const m = line.match(/^( +)/);
    if (!m) return line;
    const count = m[1].length;
    return '\t'.repeat(Math.floor(count / size)) + ' '.repeat(count % size) + line.slice(count);
  }).join('\n');
}

export function help() {
  return `tabs — convert between tabs and spaces

Usage:
  tabs [file|-] [--to-spaces <n>] [--to-tabs <n>]

Options:
  --to-spaces <n>   replace every tab with n spaces (default 4)
  --to-tabs <n>     convert leading groups of n spaces to tabs (default 4)`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (input === '') fail('No input provided');
  if (args['to-tabs'] !== undefined) {
    const n = numberOption(args['to-tabs'], 'to-tabs', 4);
    if (n < 1) fail('--to-tabs must be at least 1');
    writeText(toTabs(input.replace(/\n$/, ''), n));
  } else {
    const n = numberOption(args['to-spaces'], 'to-spaces', 4);
    if (n < 1) fail('--to-spaces must be at least 1');
    writeText(toSpaces(input, n).replace(/\n$/, ''));
  }
}
