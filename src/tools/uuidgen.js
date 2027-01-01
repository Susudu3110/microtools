import crypto from 'node:crypto';
import { parseArgs, fail, numberOption } from '../util.js';

export function generateUuids(count = 1, { upper = false, dashes = true } = {}) {
  const out = [];
  for (let i = 0; i < count; i++) {
    let u = crypto.randomUUID();
    if (!dashes) u = u.replace(/-/g, '');
    if (upper) u = u.toUpperCase();
    out.push(u);
  }
  return out;
}

export function help() {
  return `uuidgen — generate random UUID v4 values

Usage:
  uuidgen [--count <n>] [--upper] [--no-dashes]

Options:
  --count <n>    number of UUIDs (default 1)
  --upper        uppercase hex
  --no-dashes    strip hyphens`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const count = numberOption(args.count, 'count', 1);
  if (!Number.isInteger(count) || count < 1 || count > 100000) fail('--count must be between 1 and 100000');
  for (const u of generateUuids(count, { upper: !!args.upper, dashes: !args['no-dashes'] })) console.log(u);
}
