import fs from 'node:fs';
import { parseArgs, fail, numberOption, readInput } from '../util.js';

export function sortKeysDeep(v) {
  if (Array.isArray(v)) return v.map(sortKeysDeep);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeysDeep(v[k])]));
  }
  return v;
}

export function formatJson(text, { indent = 2, minify = false, sortKeys = false } = {}) {
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) { fail(`Invalid JSON: ${e.message}`); }
  if (sortKeys) parsed = sortKeysDeep(parsed);
  return minify ? JSON.stringify(parsed) : JSON.stringify(parsed, null, indent);
}

export function help() {
  return `jsonfmt — format, minify, sort and validate JSON

Usage:
  jsonfmt [file|-] [--indent <n>] [--minify] [--sort-keys]

Options:
  --indent <n>   spaces per level (default 2)
  --minify       single-line compact output
  --sort-keys    sort object keys recursively`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const file = args._[0];
  const input = file && file !== '-' ? fs.readFileSync(file, 'utf8') : await readInput('-');
  if (!input.trim()) fail('No JSON input provided');
  const indent = numberOption(args.indent, 'indent', 2);
  console.log(formatJson(input, { indent, minify: !!args.minify, sortKeys: !!args['sort-keys'] }));
}
