import { parseArgs, fail, numberOption, readInput } from '../util.js';

export function wordFreq(text, { top = 0, min = 1, ignoreCase = true } = {}) {
  const counts = new Map();
  const words = String(text).toLowerCase().match(/[a-z0-9]+(?:['’-][a-z0-9]+)*/g) || [];
  for (const w of words) {
    const k = ignoreCase ? w : w;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let rows = [...counts.entries()].filter(([, n]) => n >= min);
  rows.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (top > 0) rows = rows.slice(0, top);
  return rows;
}

export function help() {
  return `wordfreq — count word frequencies in text

Usage:
  wordfreq [file|-] [--top <n>] [--min <n>] [--json]

Options:
  --top <n>   show only the n most frequent words
  --min <n>   ignore words seen fewer than n times
  --json      machine-readable output`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No input provided');
  const rows = wordFreq(input, { top: numberOption(args.top, 'top', 0), min: numberOption(args.min, 'min', 1) });
  if (args.json) console.log(JSON.stringify(rows.map(([word, count]) => ({ word, count })), null, 2));
  else for (const [word, count] of rows) console.log(`${String(count).padStart(5)}  ${word}`);
}
