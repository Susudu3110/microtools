import fs from 'node:fs';
import { parseArgs, fail, readInput } from '../util.js';
import { csvEscape } from '../csv.js';

export function jsonToCsv(data, { delimiter = ',' } = {}) {
  const items = Array.isArray(data) ? data : [data];
  if (!items.length) return '';
  if (items.some((x) => x === null || typeof x !== 'object' || Array.isArray(x))) fail('Expected a JSON array of objects');
  const cols = [];
  for (const item of items) for (const k of Object.keys(item)) if (!cols.includes(k)) cols.push(k);
  const lines = [cols.map((c) => csvEscape(c, delimiter)).join(delimiter)];
  for (const item of items) {
    lines.push(cols.map((c) => {
      const v = item[c];
      if (v === undefined || v === null) return '';
      return csvEscape(typeof v === 'object' ? JSON.stringify(v) : v, delimiter);
    }).join(delimiter));
  }
  return lines.join('\n');
}

export function help() {
  return `json2csv — convert a JSON array of objects to CSV

Usage:
  json2csv [file|-] [--delimiter <char>]

Reads JSON from stdin when no file is given. Columns are the union of all keys.
Nested objects/arrays are serialized as JSON strings.`;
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
  console.log(jsonToCsv(data, { delimiter: typeof args.delimiter === 'string' ? args.delimiter : ',' }));
}
