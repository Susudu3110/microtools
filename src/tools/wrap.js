import { parseArgs, fail, numberOption, readInput } from '../util.js';

export function wrapText(text, width, { hard = false } = {}) {
  if (width < 1) fail('--width must be at least 1');
  const out = [];
  for (const paragraph of String(text).replace(/\r\n/g, '\n').split(/\n\s*\n/)) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let line = '';
    for (let word of words) {
      while (hard && word.length > width) {
        if (line) { out.push(line); line = ''; }
        out.push(word.slice(0, width));
        word = word.slice(width);
      }
      if (!word) continue;
      if (!line) line = word;
      else if (line.length + 1 + word.length <= width) line += ' ' + word;
      else { out.push(line); line = word; }
    }
    if (line) out.push(line);
    out.push('');
  }
  if (out[out.length - 1] === '') out.pop();
  return out.join('\n');
}

export function help() {
  return `wrap — hard-wrap text to a maximum column width

Usage:
  wrap [file|-] [--width <cols>] [--hard]

Options:
  --width <n>   maximum line width (default 80)
  --hard        break words longer than the width`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const width = numberOption(args.width, 'width', 80);
  if (width < 1) fail('--width must be at least 1');
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No input provided');
  console.log(wrapText(input, width, { hard: !!args.hard }));
}
