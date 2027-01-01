import fs from 'node:fs';
import { parseArgs, fail } from '../util.js';

function readBuffer(file) {
  if (!file || file === '-') return fs.readFileSync(0);
  return fs.readFileSync(file);
}

export function encodeBase64(buf, urlSafe = false) {
  let s = Buffer.from(buf).toString('base64');
  if (urlSafe) s = s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return s;
}

export function decodeBase64(text, urlSafe = false) {
  let s = String(text).replace(/\s+/g, '');
  if (urlSafe || /[-_]/.test(s)) s = s.replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) fail('Invalid base64 input');
  while (s.length % 4) s += '=';
  return Buffer.from(s, 'base64');
}

export function help() {
  return `b64 — base64 encode or decode files, text or stdin

Usage:
  b64 [file|-] [--decode] [--url]

Options:
  --decode   decode base64 back to bytes
  --url      use URL-safe base64 (RFC 4648 §5, no padding)`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const buf = readBuffer(args._[0]);
  if (args.decode) {
    const out = decodeBase64(buf.toString('utf8'), !!args.url);
    process.stdout.write(out);
  } else {
    console.log(encodeBase64(buf, !!args.url));
  }
}
