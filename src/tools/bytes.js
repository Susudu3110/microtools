import { parseArgs, fail } from '../util.js';

const UNITS = {
  b: 1, byte: 1, bytes: 1,
  kb: 1e3, k: 1e3, mb: 1e6, m: 1e6, gb: 1e9, g: 1e9, tb: 1e12, t: 1e12,
  kib: 1024, mib: 1024 ** 2, gib: 1024 ** 3, tib: 1024 ** 4,
};

export function parseBytes(input) {
  const m = String(input).trim().match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*([a-zA-Z]*)$/);
  if (!m) fail(`Invalid size: ${input}`);
  const n = Number(m[1]);
  const unit = (m[2] || 'b').toLowerCase();
  if (!(unit in UNITS)) fail(`Unknown unit: ${m[2]}`);
  if (n < 0) fail('Size must be non-negative');
  const bytes = n * UNITS[unit];
  if (!Number.isFinite(bytes)) fail('Size out of range');
  return Math.round(bytes);
}

export function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  const units = ['KiB', 'MiB', 'GiB', 'TiB', 'PiB'];
  let v = n;
  let i = -1;
  do { v /= 1024; i++; } while (v >= 1024 && i < units.length - 1);
  return `${Number(v.toFixed(2))} ${units[i]}`;
}

export function help() {
  return `bytes — parse and humanize byte sizes

Usage:
  bytes <size> [--bytes] [--json]

Accepts values like 1024, 1.5MB, 10MiB, 2GiB (KB/MB/GB are decimal 1000-based,
KiB/MiB/GiB are binary 1024-based).

Options:
  --bytes   print only the integer byte count
  --json    print {bytes, human} as JSON`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  if (!input) fail('Missing size');
  const n = parseBytes(input);
  const human = formatBytes(n);
  if (args.json) console.log(JSON.stringify({ bytes: n, human }, null, 2));
  else if (args.bytes) console.log(String(n));
  else console.log(`${human} (${n} bytes)`);
}
