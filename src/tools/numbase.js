import { parseArgs, fail } from '../util.js';

const NAMES = { bin: 2, oct: 8, dec: 10, hex: 16 };

export function parseRadix(v, fallback = 10) {
  if (v === undefined || v === true) return fallback;
  const n = NAMES[String(v).toLowerCase()] ?? Number(v);
  if (!Number.isInteger(n) || n < 2 || n > 36) fail(`Invalid base: ${v} (use 2-36 or bin/oct/dec/hex)`);
  return n;
}

export function parseBigIntValue(input, from) {
  let s = String(input).trim().replace(/_/g, '');
  let sign = 1n;
  if (s.startsWith('-')) { sign = -1n; s = s.slice(1); }
  else if (s.startsWith('+')) s = s.slice(1);
  let base = from;
  if (base === undefined) {
    if (/^0x/i.test(s)) { base = 16; s = s.slice(2); }
    else if (/^0b/i.test(s)) { base = 2; s = s.slice(2); }
    else if (/^0o/i.test(s)) { base = 8; s = s.slice(2); }
    else base = 10;
  } else {
    if (/^0x/i.test(s) && base === 16) s = s.slice(2);
    else if (/^0b/i.test(s) && base === 2) s = s.slice(2);
    else if (/^0o/i.test(s) && base === 8) s = s.slice(2);
  }
  if (!s) fail(`Invalid number: ${input}`);
  let out = 0n;
  const B = BigInt(base);
  const digits = '0123456789abcdefghijklmnopqrstuvwxyz';
  for (const ch of s.toLowerCase()) {
    const d = digits.indexOf(ch);
    if (d < 0 || d >= base) fail(`Invalid digit "${ch}" for base ${base}`);
    out = out * B + BigInt(d);
  }
  return sign * out;
}

export function toRadix(value, base) {
  return value.toString(base);
}

export function help() {
  return `numbase — convert integers between binary, octal, decimal and hex

Usage:
  numbase <value> [--from <base>] [--to <base>]

Base names: bin, oct, dec, hex — or any radix 2-36.
Values may use 0x / 0b / 0o prefixes. Without --to, prints all four bases.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const val = args._[0];
  if (!val) fail('Missing value');
  const from = args.from === undefined ? undefined : parseRadix(args.from);
  const n = parseBigIntValue(val, from);
  if (args.to !== undefined) {
    console.log(toRadix(n, parseRadix(args.to)));
  } else {
    console.log(`bin ${toRadix(n, 2)}`);
    console.log(`oct ${toRadix(n, 8)}`);
    console.log(`dec ${toRadix(n, 10)}`);
    console.log(`hex ${toRadix(n, 16)}`);
  }
}
