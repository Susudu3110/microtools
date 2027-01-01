import { parseArgs, fail, readInput } from '../util.js';
import { parseCsv, toObjects } from '../csv.js';

export function csvToJson(text, opts = {}) {
  return JSON.stringify(toObjects(parseCsv(text, opts)), null, 2);
}

export function help() {
  return `csv2json — convert CSV (with a header row) to a JSON array

Usage:
  csv2json [file|-] [--delimiter <char>] [--typed] [--array]

Options:
  --delimiter <c>   field separator (default ",")
  --typed           convert numbers, booleans and null instead of strings
  --array           emit array-of-arrays instead of objects`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No CSV input provided');
  const parsed = parseCsv(input, { delimiter: typeof args.delimiter === 'string' ? args.delimiter : ',', typed: !!args.typed });
  console.log(JSON.stringify(args.array ? parsed.rows : toObjects(parsed), null, 2));
}
