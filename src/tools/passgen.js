import crypto from 'node:crypto';
import { parseArgs, fail, numberOption } from '../util.js';

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?/';

export function generatePassword({ length = 20, symbols = true, digits = true, upper = true, charset = null } = {}) {
  if (!Number.isInteger(length) || length < 1) fail('--length must be a positive integer');
  let pool = charset || LOWER + (upper ? UPPER : '') + (digits ? DIGITS : '') + (symbols ? SYMBOLS : '');
  if (!pool.length) fail('Character set is empty');
  if (charset !== null) {
    return Array.from({ length }, () => pool[crypto.randomInt(pool.length)]).join('');
  }
  const sets = [LOWER, ...(upper ? [UPPER] : []), ...(digits ? [DIGITS] : []), ...(symbols ? [SYMBOLS] : [])];
  if (length < sets.length) fail(`--length must be at least ${sets.length} to include each selected character class`);
  const chars = sets.map((s) => s[crypto.randomInt(s.length)]);
  while (chars.length < length) chars.push(pool[crypto.randomInt(pool.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function help() {
  return `passgen — generate random passwords securely

Usage:
  passgen [--length <n>] [--count <n>] [--no-symbols] [--no-digits] [--lowercase-only] [--charset <chars>]

Defaults: length 20, 1 password, upper+lower+digits+symbols. Uses crypto.randomInt.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const length = numberOption(args.length, 'length', 20);
  const count = numberOption(args.count, 'count', 1);
  if (!Number.isInteger(count) || count < 1) fail('--count must be a positive integer');
  for (let i = 0; i < count; i++) {
    console.log(generatePassword({
      length,
      symbols: !args['no-symbols'],
      digits: !args['no-digits'],
      upper: !args['lowercase-only'],
      charset: typeof args.charset === 'string' ? args.charset : null,
    }));
  }
}
