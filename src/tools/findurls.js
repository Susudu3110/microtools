import { parseArgs, fail, readInput } from '../util.js';

const URL_RE = /https?:\/\/[^\s<>"'`\])]+/g;

export function findUrls(text, { unique = true } = {}) {
  const found = (String(text).match(URL_RE) || []).map((u) => u.replace(/[.,;:!?]+$/, ''));
  return unique ? [...new Set(found)] : found;
}

export function help() {
  return `findurls — extract http(s) URLs from text

Usage:
  findurls [file|-] [--all] [--json]

Options:
  --all    keep duplicates
  --json   machine-readable output`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input) fail('No input provided');
  const urls = findUrls(input, { unique: !args.all });
  if (args.json) console.log(JSON.stringify(urls, null, 2));
  else if (urls.length) console.log(urls.join('\n'));
}
