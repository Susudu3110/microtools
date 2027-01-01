import { parseArgs, fail, readInput, writeText } from '../util.js';

export function trimText(text, { collapse = true, trailing = false } = {}) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n').map((l) => (trailing ? l.replace(/\s+$/, '') : l.trim()));
  if (!collapse) return lines.join('\n');
  const out = [];
  let blank = false;
  for (const l of lines) {
    if (l === '') {
      if (!blank) out.push('');
      blank = true;
    } else {
      out.push(l);
      blank = false;
    }
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out.join('\n');
}

export function help() {
  return `trimtext — trim lines and collapse repeated blank lines

Usage:
  trimtext [file|-] [--no-collapse] [--trailing]
  cat notes.txt | trimtext

Options:
  --no-collapse   keep every blank line
  --trailing      only strip trailing whitespace (keep indentation)`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input) fail('No input provided');
  writeText(trimText(input, { collapse: !args['no-collapse'], trailing: !!args.trailing }));
}
