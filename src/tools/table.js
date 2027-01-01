import fs from 'node:fs';
import { parseArgs, fail, readInput } from '../util.js';
import { parseCsv, toObjects } from '../csv.js';

export function renderTable(rows, columns = null) {
  if (!Array.isArray(rows) || !rows.length) fail('Need at least one row to render a table');
  const cols = columns || [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const data = rows.map((r) => cols.map((c) => (r[c] === undefined || r[c] === null ? '' : String(r[c]).replace(/\n/g, ' '))));
  const widths = cols.map((c, i) => Math.max(String(c).length, ...data.map((r) => [...r[i]].length)));
  const pad = (s, w) => s + ' '.repeat(Math.max(0, w - [...s].length));
  const border = '+' + widths.map((w) => '-'.repeat(w + 2)).join('+') + '+';
  const lines = [border, '| ' + cols.map((c, i) => pad(String(c), widths[i])).join(' | ') + ' |', border];
  for (const r of data) lines.push('| ' + r.map((v, i) => pad(v, widths[i])).join(' | ') + ' |');
  lines.push(border);
  return lines.join('\n');
}

export function help() {
  return `table — render JSON or CSV data as an ASCII table

Usage:
  table [file|-] [--delimiter <char>]

Input is auto-detected: JSON array of objects, or CSV/TSV with a header row.
Reads stdin when no file is given.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No input provided');
  let rows;
  const trimmed = input.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    let data;
    try { data = JSON.parse(trimmed); } catch (e) { fail(`Invalid JSON: ${e.message}`); }
    rows = Array.isArray(data) ? data : [data];
    if (rows.some((r) => r === null || typeof r !== 'object' || Array.isArray(r))) fail('JSON rows must be objects');
  } else {
    const delimiter = typeof args.delimiter === 'string' ? args.delimiter : (args._[0] && args._[0].toLowerCase().endsWith('.tsv') ? '\t' : ',');
    rows = toObjects(parseCsv(input, { delimiter }));
  }
  console.log(renderTable(rows));
}
