import fs from 'node:fs';
import { parseArgs, fail, readInput } from '../util.js';

export function parsePath(path) {
  const parts = [];
  let cur = '';
  for (let i = 0; i < path.length; i++) {
    const ch = path[i];
    if (ch === '.') {
      if (cur) { parts.push(cur); cur = ''; }
    } else if (ch === '[') {
      if (cur) { parts.push(cur); cur = ''; }
      const end = path.indexOf(']', i);
      if (end < 0) fail(`Invalid path: ${path}`);
      let inner = path.slice(i + 1, end).trim();
      if (/^(['"]).*\1$/.test(inner)) inner = inner.slice(1, -1);
      if (inner === '*') fail('Wildcards are not supported in jsonget paths');
      parts.push(/^\d+$/.test(inner) ? Number(inner) : inner);
      i = end;
    } else {
      cur += ch;
    }
  }
  if (cur) parts.push(cur);
  return parts;
}

export function getPath(obj, path) {
  const parts = Array.isArray(path) ? path : parsePath(path);
  let cur = obj;
  for (const p of parts) {
    if (cur === null || cur === undefined || !(p in Object(cur))) return { found: false };
    cur = cur[p];
  }
  return { found: true, value: cur };
}

export function help() {
  return `jsonget — read a value from JSON with a dot/bracket path

Usage:
  jsonget <path> [file|-] [--json]

Examples:
  jsonget user.name data.json
  cat data.json | jsonget 'items[0].id'
  jsonget meta.tags[2] data.json --json

Options:
  --json   always print the value as JSON (strings quoted)`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const p = args._[0];
  const file = args._[1];
  if (!p) fail('Missing path');
  const input = file && file !== '-' ? fs.readFileSync(file, 'utf8') : await readInput('-');
  let data;
  try { data = JSON.parse(input); } catch (e) { fail(`Invalid JSON: ${e.message}`); }
  const res = getPath(data, p);
  if (!res.found) fail(`Path not found: ${p}`, 2);
  const v = res.value;
  if (args.json || (v !== null && typeof v === 'object')) console.log(JSON.stringify(v, null, args.json ? 0 : 2));
  else if (v === undefined) console.log('null');
  else console.log(String(v));
}
