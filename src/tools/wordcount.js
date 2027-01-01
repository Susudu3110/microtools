import { parseArgs, fail, numberOption, readInput } from '../util.js';

export function countText(text, { wpm = 200 } = {}) {
  const s = String(text);
  const lines = s === '' ? 0 : s.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n').length;
  const words = (s.trim().match(/\S+/g) || []).length;
  const chars = [...s].length;
  const bytes = Buffer.byteLength(s, 'utf8');
  const sentences = (s.match(/[.!?]+(?:\s|$)/g) || []).length;
  const readSeconds = Math.round((words / wpm) * 60);
  return { lines, words, chars, bytes, sentences, readSeconds, readTime: formatRead(readSeconds) };
}

function formatRead(sec) {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m}m ${s}s` : `${m}m`;
}

export function help() {
  return `wordcount — count lines, words, characters and reading time

Usage:
  wordcount [file|-] [--wpm <n>] [--json]

Options:
  --wpm <n>   reading speed in words per minute (default 200)
  --json      machine-readable output`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (input === '') fail('No input provided');
  const wpm = numberOption(args.wpm, 'wpm', 200);
  const c = countText(input, { wpm });
  if (args.json) console.log(JSON.stringify(c, null, 2));
  else {
    console.log(`lines     ${c.lines}`);
    console.log(`words     ${c.words}`);
    console.log(`chars     ${c.chars}`);
    console.log(`bytes     ${c.bytes}`);
    console.log(`sentences ${c.sentences}`);
    console.log(`read time ${c.readTime} (${c.readSeconds}s at ${wpm} wpm)`);
  }
}
