import { parseArgs, fail, readTextOrFile } from '../util.js';

export function encodeUrlComponent(text) {
  return encodeURIComponent(String(text));
}

export function decodeUrlComponent(text) {
  try { return decodeURIComponent(String(text)); } catch { fail('Invalid percent-encoding'); }
}

export function help() {
  return `urlcode — percent-encode or decode URL text

Usage:
  urlcode [text|file|-] [--decode] [--full]

Options:
  --decode   decode %XX escapes
  --full     encode/decode a whole URL instead of a component`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readTextOrFile(args._[0]);
  if (input === '') fail('No input provided');
  const txt = input.replace(/\n$/, '');
  if (args.decode) {
    try { console.log(args.full ? decodeURI(txt) : decodeURIComponent(txt)); }
    catch { fail('Invalid percent-encoding'); }
  } else {
    console.log(args.full ? encodeURI(txt) : encodeURIComponent(txt));
  }
}
