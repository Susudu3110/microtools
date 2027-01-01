import fs from 'node:fs';
import { parseArgs, fail, readInput } from '../util.js';

export function encodeHex(buf, spaces = false) {
  const h = Buffer.from(buf).toString('hex');
  return spaces ? h.replace(/(..)(?=.)/g, '$1 ') : h;
}

export function decodeHex(text) {
  const clean = String(text).replace(/0x/gi, '').replace(/[\s:,-]/g, '');
  if (!/^[0-9a-fA-F]*$/.test(clean)) fail('Invalid hex input');
  if (clean.length % 2) fail('Hex input must have an even number of digits');
  return Buffer.from(clean, 'hex');
}

export function help() {
  return `hexcode — convert text to hexadecimal bytes and back

Usage:
  hexcode [text|file|-] [--decode] [--spaces]

Options:
  --decode   interpret hex bytes as UTF-8 text
  --spaces   separate encoded bytes with spaces`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const src = args._[0];
  const buf = !src || src === '-'
    ? fs.readFileSync(0)
    : fs.existsSync(src) && fs.statSync(src).isFile() ? fs.readFileSync(src) : Buffer.from(src, 'utf8');
  if (args.decode) process.stdout.write(decodeHex(buf.toString('utf8')));
  else console.log(encodeHex(buf, !!args.spaces));
}
