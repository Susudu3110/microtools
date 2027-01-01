import fs from 'node:fs';
import { parseArgs, fail } from '../util.js';

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

export function crc32(buf) {
  let c = 0xffffffff;
  for (const b of Buffer.from(buf)) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function help() {
  return `crc32 — compute CRC-32 checksums

Usage:
  crc32 [file|-] [--dec]

Prints an 8-digit lowercase hex checksum, or decimal with --dec.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const src = args._[0];
  const buf = src && src !== '-' ? fs.readFileSync(src) : fs.readFileSync(0);
  const value = crc32(buf);
  console.log(args.dec ? String(value) : value.toString(16).padStart(8, '0'));
}
