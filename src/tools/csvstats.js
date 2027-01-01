import { parseArgs, fail, readInput } from '../util.js';
import { parseCsv } from '../csv.js';

export function csvStats(text, opts = {}) {
  const { header, rows } = parseCsv(text, opts);
  const cols = header.map((name, i) => {
    const values = rows.map((r) => r[i] ?? '');
    const nonEmpty = values.filter((v) => v !== '');
    const numericValues = nonEmpty.filter((v) => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim()));
    const nums = numericValues.map(Number);
    const numeric = nonEmpty.length > 0 && numericValues.length === nonEmpty.length;
    const unique = new Set(nonEmpty).size;
    const stat = { name, empty: values.length - nonEmpty.length, unique, numeric: false };
    if (numeric) {
      const sum = nums.reduce((a, b) => a + b, 0);
      stat.numeric = true;
      stat.min = Math.min(...nums);
      stat.max = Math.max(...nums);
      stat.mean = +(sum / nums.length).toFixed(4);
    }
    return stat;
  });
  return { rows: rows.length, columns: header.length, columns_detail: cols };
}

export function help() {
  return `csvstats — summarize columns in a CSV file

Usage:
  csvstats [file|-] [--delimiter <char>] [--json]

Reports row/column counts, empty cells, unique values and numeric min/max/mean.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No CSV input provided');
  const stats = csvStats(input, { delimiter: typeof args.delimiter === 'string' ? args.delimiter : ',' });
  if (args.json) { console.log(JSON.stringify(stats, null, 2)); return; }
  console.log(`${stats.rows} rows, ${stats.columns} columns`);
  for (const c of stats.columns_detail) {
    let extra = `unique=${c.unique} empty=${c.empty}`;
    if (c.numeric) extra += ` min=${c.min} max=${c.max} mean=${c.mean}`;
    console.log(`  ${c.name.padEnd(18)} ${extra}`);
  }
}
