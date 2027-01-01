import { parseArgs, fail } from '../util.js';

const TABLE = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];
const VALID = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/i;

export function toRoman(n) {
  if (!Number.isInteger(n) || n < 1 || n > 3999) fail('Roman numerals support integers from 1 to 3999');
  let out = '';
  let x = n;
  for (const [v, s] of TABLE) { while (x >= v) { out += s; x -= v; } }
  return out;
}

export function fromRoman(s) {
  const up = String(s).trim().toUpperCase();
  if (!up || !VALID.test(up)) fail(`Invalid Roman numeral: ${s}`);
  let total = 0;
  for (let i = 0; i < up.length; i++) {
    const v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }[up[i]];
    const next = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }[up[i + 1]] || 0;
    total += v < next ? -v : v;
  }
  return total;
}

export function help() {
  return `roman — convert between Roman numerals and numbers

Usage:
  roman <number | roman-numeral>

Examples:
  roman 2027     # -> MMXXVII
  roman MMXXVII  # -> 2027`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const val = args._[0];
  if (!val) fail('Missing value');
  if (/^\d+$/.test(val)) console.log(toRoman(Number(val)));
  else if (/^[ivxlcdm]+$/i.test(val)) console.log(fromRoman(val));
  else fail(`Not a number or Roman numeral: ${val}`);
}
