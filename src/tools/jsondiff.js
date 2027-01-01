import fs from 'node:fs';
import { parseArgs, fail } from '../util.js';

export function diffJson(a, b, path = '') {
  const out = [];
  if (a === b) return out;
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  if (isObj(a) && isObj(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of [...keys].sort()) {
      const p = path ? `${path}.${k}` : k;
      if (!(k in a)) out.push({ path: p, type: 'added', after: b[k] });
      else if (!(k in b)) out.push({ path: p, type: 'removed', before: a[k] });
      else out.push(...diffJson(a[k], b[k], p));
    }
    return out;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
      const p = `${path}[${i}]`;
      if (i >= a.length) out.push({ path: p, type: 'added', after: b[i] });
      else if (i >= b.length) out.push({ path: p, type: 'removed', before: a[i] });
      else out.push(...diffJson(a[i], b[i], p));
    }
    return out;
  }
  out.push({ path: path || '$', type: 'changed', before: a, after: b });
  return out;
}

export function help() {
  return `jsondiff — show structural differences between two JSON files

Usage:
  jsondiff <a.json> <b.json> [--json]

Options:
  --json   machine-readable output

Exits 0 when identical, 1 when differences exist.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  if (args._.length !== 2) fail('Provide exactly two JSON files');
  const load = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { fail(`${f}: ${e.message}`); } };
  const changes = diffJson(load(args._[0]), load(args._[1]));
  if (args.json) console.log(JSON.stringify(changes, null, 2));
  else {
    if (!changes.length) console.log('No differences');
    for (const c of changes) {
      const fmt = (v) => JSON.stringify(v);
      if (c.type === 'changed') console.log(`~ ${c.path}: ${fmt(c.before)} -> ${fmt(c.after)}`);
      else if (c.type === 'added') console.log(`+ ${c.path}: ${fmt(c.after)}`);
      else console.log(`- ${c.path}: ${fmt(c.before)}`);
    }
  }
  if (changes.length) process.exitCode = 1;
}
