import { parseArgs, fail, readInput } from '../util.js';

export function jsonlToArray(text) {
  const out = [];
  text.split('\n').forEach((line, idx) => {
    if (!line.trim()) return;
    try { out.push(JSON.parse(line)); } catch (e) { fail(`Line ${idx + 1}: invalid JSON (${e.message})`); }
  });
  return out;
}

export function arrayToJsonl(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { fail(`Invalid JSON: ${e.message}`); }
  if (!Array.isArray(data)) fail('Input must be a JSON array');
  return data.map((x) => JSON.stringify(x)).join('\n');
}

export function normalizeJsonl(text, compact = false) {
  return jsonlToArray(text).map((x) => JSON.stringify(x, null, compact ? 0 : 0)).join('\n');
}

export function help() {
  return `jsonl — convert between JSON Lines and JSON arrays

Usage:
  jsonl [file|-]                validate and normalize JSON Lines
  jsonl --to-array [file|-]     JSON Lines -> JSON array
  jsonl --from-array [file|-]   JSON array -> JSON Lines`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No input provided');
  if (args['from-array']) console.log(arrayToJsonl(input));
  else if (args['to-array']) console.log(JSON.stringify(jsonlToArray(input), null, 2));
  else console.log(normalizeJsonl(input));
}
