import fs from 'node:fs';
import { parseArgs, fail } from '../util.js';

export function deepMerge(a, b, { concatArrays = false } = {}) {
  if (Array.isArray(a) && Array.isArray(b)) return concatArrays ? [...a, ...b] : b;
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const out = { ...a };
    for (const k of Object.keys(b)) out[k] = k in out ? deepMerge(out[k], b[k], { concatArrays }) : b[k];
    return out;
  }
  return b;
}

export function help() {
  return `jsonmerge — deep-merge two or more JSON files

Usage:
  jsonmerge <base.json> <override.json> [more.json ...] [--concat-arrays]

Objects are merged recursively; later values win. Arrays are replaced unless
--concat-arrays is given.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  if (args._.length < 2) fail('Provide at least two JSON files');
  let acc;
  for (const file of args._) {
    let data;
    try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { fail(`${file}: ${e.message}`); }
    acc = acc === undefined ? data : deepMerge(acc, data, { concatArrays: !!args['concat-arrays'] });
  }
  console.log(JSON.stringify(acc, null, 2));
}
