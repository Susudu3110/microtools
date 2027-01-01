import { parseArgs, fail, readInput } from '../util.js';
import { parseCsv } from '../csv.js';

export function csvToMarkdown(text, { delimiter = ',', align = '' } = {}) {
  const { header, rows } = parseCsv(text, { delimiter });
  if (!header.length) fail('Empty CSV');
  const cols = header.length;
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const sep = Array(cols).fill(align === 'center' ? ':---:' : align === 'right' ? '---:' : align === 'left' ? ':---' : '---');
  const lines = [`| ${header.map(esc).join(' | ')} |`, `| ${sep.join(' | ')} |`];
  for (const r of rows) lines.push(`| ${Array.from({ length: cols }, (_, i) => esc(r[i] ?? '')).join(' | ')} |`);
  return lines.join('\n');
}

export function help() {
  return `csv2md — convert CSV to a Markdown table

Usage:
  csv2md [file|-] [--delimiter <char>] [--align left|center|right]

The first CSV row becomes the table header. Pipes are escaped automatically.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No CSV input provided');
  console.log(csvToMarkdown(input, { delimiter: typeof args.delimiter === 'string' ? args.delimiter : ',', align: args.align || '' }));
}
