import { parseArgs, fail } from '../util.js';

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function underThousand(n) {
  let out = '';
  if (n >= 100) {
    out += `${ONES[Math.floor(n / 100)]} hundred`;
    n %= 100;
    if (n) out += ' ';
  }
  if (n >= 20) {
    out += TENS[Math.floor(n / 10)];
    if (n % 10) out += `-${ONES[n % 10]}`;
  } else if (n > 0) {
    out += ONES[n];
  }
  return out;
}

export function numberToWords(value) {
  if (!/^-?\d+$/.test(String(value).replace(/,/g, ''))) fail(`Expected an integer, got: ${value}`);
  let n = BigInt(String(value).replace(/,/g, ''));
  if (n === 0n) return 'zero';
  let negative = false;
  if (n < 0n) { negative = true; n = -n; }
  if (n >= 1000n ** BigInt(SCALES.length)) fail('Number is too large (max 999 trillion)');
  const groups = [];
  let i = 0;
  while (n > 0n) {
    const chunk = Number(n % 1000n);
    if (chunk) groups.push({ chunk, scale: SCALES[i] });
    n /= 1000n;
    i++;
  }
  const parts = groups.reverse().map(({ chunk, scale }) => `${underThousand(chunk)}${scale ? ' ' + scale : ''}`);
  return (negative ? 'negative ' : '') + parts.join(' ');
}

export function help() {
  return `numwords — convert an integer into English words

Usage:
  numwords <integer>

Examples:
  numwords 123           # one hundred twenty-three
  numwords -42           # negative forty-two
  numwords 1000000       # one million`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const val = args._[0];
  if (val === undefined) fail('Missing integer');
  console.log(numberToWords(val));
}
