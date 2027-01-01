import { parseArgs, fail } from '../util.js';

export function parseTimestamp(input) {
  const s = String(input).trim();
  if (/^-?\d+(?:\.\d+)?$/.test(s)) {
    const n = Number(s);
    const ms = Math.abs(n) >= 1e11 ? n : n * 1000;
    return new Date(ms);
  }
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) fail(`Invalid timestamp or date: ${input}`);
  return d;
}

export function formatTimestamp(d, mode = 'iso') {
  if (mode === 'unix') return String(Math.floor(d.getTime() / 1000));
  if (mode === 'ms') return String(d.getTime());
  if (mode === 'date') return d.toISOString().slice(0, 10);
  return d.toISOString();
}

export function help() {
  return `tstamp — parse and convert timestamps and dates

Usage:
  tstamp [value] [--unix] [--ms] [--date]

No value uses the current time. Plain numbers are treated as Unix seconds
(13+ digits or >= 1e11 as milliseconds); strings use ISO/date parsing.

Options:
  --unix   print Unix seconds
  --ms     print Unix milliseconds
  --date   print YYYY-MM-DD (UTC)`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const val = args._[0];
  const d = val === undefined ? new Date() : parseTimestamp(val);
  const mode = args.unix ? 'unix' : args.ms ? 'ms' : args.date ? 'date' : 'iso';
  console.log(formatTimestamp(d, mode));
}
