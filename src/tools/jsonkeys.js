import fs from 'node:fs';
import { parseArgs, fail, numberOption, readInput } from '../util.js';

export function jsonPaths(value, { maxDepth = Infinity, prefix = '' } = {}) {
  const out = [];
  function walk(v, p, depth) {
    const container = v !== null && typeof v === 'object';
    if (container && depth >= maxDepth) {
      if (p) out.push(p);
      return;
    }
    if (Array.isArray(v)) {
      if (!v.length && p) out.push(p);
      v.forEach((item, i) => walk(item, `${p}[${i}]`, depth + 1));
    } else if (container) {
      const keys = Object.keys(v);
      if (!keys.length && p) out.push(p);
      for (const k of keys) walk(v[k], p ? `${p}.${k}` : k, depth + 1);
    } else if (p) out.push(p);
  }
  walk(value, prefix, 0);
  return out;
}

export function help() {
  return `jsonkeys — list every key path in a JSON document

Usage:
  jsonkeys [file|-] [--depth <n>] [--json]

Options:
  --depth <n>   maximum nesting depth to descend
  --json        machine-readable output`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const file = args._[0];
  const input = file && file !== '-' ? fs.readFileSync(file, 'utf8') : await readInput('-');
  let data;
  try { data = JSON.parse(input); } catch (e) { fail(`Invalid JSON: ${e.message}`); }
  const paths = jsonPaths(data, { maxDepth: numberOption(args.depth, 'depth', Infinity) });
  if (args.json) console.log(JSON.stringify(paths, null, 2));
  else console.log(paths.join('\n'));
}
