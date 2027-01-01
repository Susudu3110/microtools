import { parseArgs, fail, readInput } from '../util.js';

export function stripAnsi(text) {
  return String(text)
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b[ -/]*[0-~]/g, '');
}

export function help() {
  return `stripansi — remove ANSI escape codes and terminal colors

Usage:
  stripansi [file|-]
  some-colorful-command | stripansi

Strips CSI color codes, OSC sequences and simple ESC sequences.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (input === '') fail('No input provided');
  process.stdout.write(stripAnsi(input));
}
