import fs from 'node:fs';
import crypto from 'node:crypto';
import { parseArgs, fail } from '../util.js';

const ALGOS = new Set(['sha256', 'sha1', 'md5', 'sha512', 'sha384']);

export function hashBuffer(buf, algo = 'sha256') {
  if (!ALGOS.has(algo)) fail(`Unsupported algorithm: ${algo} (use ${[...ALGOS].join(', ')})`);
  return crypto.createHash(algo).update(buf).digest('hex');
}

export function help() {
  return `hashsum — hash files or stdin with sha256/sha1/md5/sha512

Usage:
  hashsum [file ...] [--algo <name>]

With no file (or "-") reads stdin. Default algorithm: sha256.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const algo = args.algo === undefined ? 'sha256' : String(args.algo).toLowerCase();
  if (!ALGOS.has(algo)) fail(`Unsupported algorithm: ${algo} (use ${[...ALGOS].join(', ')})`);
  const files = args._.filter((f) => f !== '-');
  if (!files.length) {
    console.log(hashBuffer(fs.readFileSync(0), algo));
    return;
  }
  for (const f of files) {
    if (!fs.existsSync(f)) fail(`No such file: ${f}`);
    console.log(`${hashBuffer(fs.readFileSync(f), algo)}  ${f}`);
  }
}
