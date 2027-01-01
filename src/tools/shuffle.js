import { parseArgs, fail, numberOption, readInput } from '../util.js';

export function shuffleLines(lines, { seed = null, pick = 0 } = {}) {
  let state = seed === null ? null : (Number(seed) >>> 0) || 1;
  const rand = seed === null
    ? () => {
      let r = 0;
      for (let i = 0; i < 6; i++) r = r * 256 + Math.floor(Math.random() * 256);
      return r / 2 ** 48;
    }
    : () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  const arr = [...lines];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return pick > 0 ? arr.slice(0, pick) : arr;
}

export function help() {
  return `shuffle — randomly shuffle lines or pick a few

Usage:
  shuffle [file|-] [--seed <n>] [--pick <n>]

Options:
  --seed <n>   deterministic shuffle
  --pick <n>   print only n randomly chosen lines`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (input === '') fail('No input provided');
  const lines = input.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
  const seed = args.seed === undefined ? null : numberOption(args.seed, 'seed', 1);
  const pick = numberOption(args.pick, 'pick', 0);
  if (!Number.isInteger(pick) || pick < 0) fail('--pick must be a non-negative integer');
  const out = shuffleLines(lines, { seed, pick });
  if (out.length) console.log(out.join('\n'));
}
