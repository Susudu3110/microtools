import { parseArgs, fail, readTextOrFile } from '../util.js';

export function slugify(input, { sep = '-', max = 0 } = {}) {
  let s = String(input).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const safe = sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  s = s.replace(/[^a-z0-9]+/g, sep).replace(new RegExp(`^${safe}+|${safe}+$`, 'g'), '');
  if (max > 0 && s.length > max) s = s.slice(0, max).replace(new RegExp(`${safe}+$`), '');
  return s;
}

export function help() {
  return `slug — turn text into URL-safe slugs

Usage:
  slug [text|file|-] [--sep <char>] [--max <length>]

Reads from stdin when no text/file is given.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readTextOrFile(args._[0]);
  if (!input.trim()) fail('No text provided');
  const max = args.max === undefined ? 0 : Number(args.max);
  if (!Number.isInteger(max) || max < 0) fail('--max must be a non-negative integer');
  const out = slugify(input, { sep: typeof args.sep === 'string' ? args.sep : '-', max });
  if (!out) fail('Could not produce a slug from the input');
  console.log(out);
}
