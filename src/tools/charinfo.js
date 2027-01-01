import { parseArgs, fail, readInput, readTextOrFile } from '../util.js';

export function charInfo(text) {
  return [...String(text)].map((ch) => {
    const cp = ch.codePointAt(0);
    const hex = cp.toString(16).toUpperCase().padStart(4, '0');
    return {
      char: ch,
      codePoint: `U+${hex}`,
      decimal: cp,
      utf8: Buffer.from(ch).toString('hex'),
      utf16: [...Array(ch.length).keys()].map((i) => ch.charCodeAt(i).toString(16).padStart(4, '0')).join(' '),
      html: `&#${cp};`,
      url: encodeURIComponent(ch),
    };
  });
}

export function help() {
  return `charinfo — inspect Unicode code points of text

Usage:
  charinfo <text|file|->

For each character shows the code point, decimal value, UTF-8/UTF-16 bytes,
HTML entity and URL encoding.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  let input;
  if (args._.length === 1) input = await readTextOrFile(args._[0]);
  else if (args._.length > 1) input = args._.join(' ');
  else input = await readInput('-');
  input = input.replace(/\n$/, '');
  if (input === '') fail('No text provided');
  const rows = charInfo(input);
  for (const r of rows) {
    const disp = r.char === ' ' ? 'SPACE' : r.char;
    console.log(`${disp}\t${r.codePoint}\tdec=${r.decimal}\tutf8=${r.utf8}\thtml=${r.html}`);
  }
}
