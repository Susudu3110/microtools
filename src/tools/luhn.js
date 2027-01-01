import { parseArgs, fail } from '../util.js';

export function luhnCheckDigit(payload) {
  const digits = String(payload).replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits)) fail('Payload must contain only digits');
  let sum = 0;
  let double = true;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (double) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    double = !double;
  }
  return String((10 - (sum % 10)) % 10);
}

export function luhnValid(number) {
  const digits = String(number).replace(/[\s-]/g, '');
  if (!/^\d{2,}$/.test(digits)) fail('Number must contain at least 2 digits');
  return luhnCheckDigit(digits.slice(0, -1)) === digits[digits.length - 1];
}

export function help() {
  return `luhn — validate numbers and generate Luhn check digits

Usage:
  luhn <number>                    check if a number passes the Luhn test
  luhn --generate <digits>         append the correct check digit

Spaces and hyphens are ignored. Used by credit cards, IMEI and some ID numbers.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0] ?? (typeof args.generate === 'string' ? args.generate : undefined);
  if (!input) fail('Missing number');
  if (args.generate) {
    console.log(input + luhnCheckDigit(input));
    return;
  }
  const ok = luhnValid(input);
  if (args.json) console.log(JSON.stringify({ number: input, valid: ok }, null, 2));
  else console.log(ok ? `${input} is valid` : `${input} is NOT valid`);
  if (!ok) process.exitCode = 1;
}
