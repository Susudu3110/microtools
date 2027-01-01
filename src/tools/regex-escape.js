import { parseArgs, fail, readTextOrFile } from '../util.js';

export function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function help() {
  return `regex-escape — escape regex metacharacters in text

Usage:
  regex-escape [text|file|-]

Wraps . * + ? ^ $ { } ( ) | [ ] \\ with backslashes.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readTextOrFile(args._[0]);
  if (input === '') fail('No input provided');
  console.log(escapeRegex(input.replace(/\n$/, '')));
}
